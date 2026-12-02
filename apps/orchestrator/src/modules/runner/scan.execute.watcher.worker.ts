import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { logger } from '../../common/logger.js';
import { ENV, type Env } from '../../config/env.js';
import { redisConnectionOptions, WORKER_SETTINGS, type QueueName } from '../../queue/queues.js';
// Value (not `type`) imports: `emitDecoratorMetadata` needs runtime refs for
// Nest to resolve these constructor params in ScanExecuteWatcherRunner.
import { QueueService } from '../../queue/queue.service.js';
import { ScansService } from '../scans/scans.service.js';
import { DockerJobWatcher } from './docker-job-watcher.js';
import { JobWatcherService, type JobWatchOutcome } from './job-watcher.js';

export const SCAN_EXECUTE_WATCHER_QUEUE: QueueName = 'scan.execute.watcher';

const ACTIVE_POLL_MS = 5000;
const DEFAULT_DOCKER_GRACE_MS = 10_000;

export interface ScanExecuteWatcherPayload {
  scanId: string;
  orgId: string;
  jobName: string;
  secretName: string;
  /** Docker only: the container must have delivered its callback by this time. */
  deadlineAt?: string;
  /** Docker only: stamped once a clean exit starts the callback grace window. */
  exitedAt?: string;
}

interface WatchTarget {
  check(jobName: string): Promise<JobWatchOutcome>;
}

/** A callback that arrives late leaves the scan terminal; recovery must not retry. */
function isTerminalTransition(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'INVALID_STATE_TRANSITION'
  );
}

async function ignoreTerminal(transition: () => Promise<void>): Promise<void> {
  try {
    await transition();
  } catch (error) {
    if (isTerminalTransition(error)) return;
    throw error;
  }
}

/**
 * A Docker container that stopped without finalising the scan has lost its
 * results: the runner's workspace is gone, so the only safe outcome is a
 * visible INCOMPLETE_RESULTS failure. Exit 0 gets a grace window for a
 * callback that is still in flight; a non-zero exit is already a failure.
 */
async function recoverDockerExit(
  env: Env,
  payload: ScanExecuteWatcherPayload,
  exitCode: number,
  scans: ScansService,
  queues: QueueService,
): Promise<void> {
  const { scanId, orgId, secretName } = payload;
  if (exitCode !== 0) {
    await ignoreTerminal(() =>
      scans.markJobFailed(
        scanId,
        orgId,
        'INCOMPLETE_RESULTS',
        `Runner container exited with code ${exitCode}; results were not received.`,
        secretName,
      ),
    );
    return;
  }
  if (payload.exitedAt === undefined) {
    await queues.enqueue(
      SCAN_EXECUTE_WATCHER_QUEUE,
      'watch',
      { ...payload, exitedAt: new Date().toISOString() },
      { delay: env.DOCKER_CALLBACK_GRACE_MS ?? DEFAULT_DOCKER_GRACE_MS },
    );
    return;
  }
  await ignoreTerminal(() =>
    scans.markJobFailed(
      scanId,
      orgId,
      'INCOMPLETE_RESULTS',
      'Runner exited without a completion callback; results were not received.',
      secretName,
    ),
  );
}

/**
 * P3-16: poll the runner until terminal. Kubernetes Jobs surface as
 * succeeded/failed; local Docker containers surface as exited, where a clean
 * exit still gets a grace window for the signed callback before the lost
 * result fails the scan.
 */
export function createScanExecuteWatcherWorker(
  env: Env,
  watcher: WatchTarget,
  scans: ScansService,
  queues: QueueService,
): Worker {
  const worker = new Worker(
    SCAN_EXECUTE_WATCHER_QUEUE,
    async (job: Job<ScanExecuteWatcherPayload>) => {
      const payload = job.data;
      const { scanId, orgId, jobName, secretName } = payload;
      const docker = env.RUNNER_DRIVER === 'docker';
      logger.info({ scanId, jobName }, 'watching scan job');

      let outcome: JobWatchOutcome;
      try {
        outcome = await watcher.check(jobName);
      } catch (error) {
        logger.error({ err: error, scanId, jobName }, 'watcher check failed');
        throw error;
      }

      switch (outcome.state) {
        case 'succeeded':
          await ignoreTerminal(() => scans.markJobSucceeded(scanId, orgId, secretName));
          break;
        case 'failed':
          await ignoreTerminal(() =>
            scans.markJobFailed(
              scanId,
              orgId,
              outcome.reason,
              outcome.message ?? 'Job failed.',
              secretName,
            ),
          );
          break;
        case 'not_found':
          await ignoreTerminal(() =>
            scans.markJobFailed(
              scanId,
              orgId,
              'INCOMPLETE_RESULTS',
              docker
                ? 'Runner container not found; callback may have been lost.'
                : 'Job not found; callback may have been lost.',
              secretName,
            ),
          );
          break;
        case 'exited':
          // Docker only: the process ended. A clean exit may still have a
          // callback in flight, so wait one grace window before failing closed.
          if (!docker) throw new Error(`unexpected watcher outcome ${outcome.state}`);
          await recoverDockerExit(env, payload, outcome.exitCode, scans, queues);
          break;
        case 'active': {
          const deadline =
            payload.deadlineAt === undefined ? Number.NaN : Date.parse(payload.deadlineAt);
          if (docker && Number.isFinite(deadline) && Date.now() >= deadline) {
            await ignoreTerminal(() =>
              scans.markJobFailed(
                scanId,
                orgId,
                'INCOMPLETE_RESULTS',
                'Runner deadline exceeded; completion callback was not received.',
                secretName,
              ),
            );
            break;
          }
          // Re-enqueue a fresh watcher tick (idempotent: BullMQ dedupes by
          // `job.id` only, so we add a new job with a delay).
          await queues.enqueue(SCAN_EXECUTE_WATCHER_QUEUE, 'watch', payload, {
            delay: ACTIVE_POLL_MS,
          });
          break;
        }
        default:
          throw new Error(
            `unexpected watcher outcome ${String((outcome as { state: string }).state)}`,
          );
      }
    },
    {
      connection: redisConnectionOptions(env),
      settings: WORKER_SETTINGS,
    },
  );

  worker.on('error', (error: Error) =>
    logger.error({ err: error }, 'scan.execute.watcher worker error'),
  );
  worker.on('failed', (job: Job | undefined, error: Error) => {
    if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return;
    queues
      .moveToDlq(SCAN_EXECUTE_WATCHER_QUEUE, job, error)
      .catch((dlqError: unknown) =>
        logger.error({ err: dlqError, jobId: job.id }, 'failed to dead-letter watcher job'),
      );
  });

  return worker;
}

/** Owns the scan.execute.watcher worker for the process lifetime. */
@Injectable()
export class ScanExecuteWatcherRunner implements OnApplicationShutdown {
  private worker?: Worker;
  private started = false;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly watcher: JobWatcherService,
    private readonly dockerWatcher: DockerJobWatcher,
    private readonly scans: ScansService,
    private readonly queues: QueueService,
  ) {}

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    // Both drivers get a lost-callback fallback: Kubernetes polls the Job,
    // Docker inspects the container and applies a callback deadline.
    const watcher = this.env.RUNNER_DRIVER === 'docker' ? this.dockerWatcher : this.watcher;
    this.worker = createScanExecuteWatcherWorker(this.env, watcher, this.scans, this.queues);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
  }
}
