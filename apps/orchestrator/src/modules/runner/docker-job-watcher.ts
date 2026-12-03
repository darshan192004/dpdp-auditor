import { Injectable } from '@nestjs/common';
import { DockerRunner } from './docker-driver.js';
import type { JobWatchOutcome } from './job-watcher.js';

/**
 * Local-Docker equivalent of the Kubernetes Job watcher (architecture.md §11).
 * The container is the unit of work, so a stopped container without the
 * runner's signed completion callback is a lost result and must fail visibly.
 */
@Injectable()
export class DockerJobWatcher {
  constructor(private readonly docker: DockerRunner) {}

  check(jobName: string): Promise<JobWatchOutcome> {
    return this.docker.inspect(jobName);
  }
}
