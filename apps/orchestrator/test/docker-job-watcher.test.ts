import { describe, expect, it, vi } from 'vitest';
import { DockerJobWatcher } from '../src/modules/runner/docker-job-watcher.js';
import type { DockerRunner } from '../src/modules/runner/docker-driver.js';

describe('DockerJobWatcher', () => {
  it('delegates container inspection to the Docker driver', async () => {
    const docker = {
      inspect: vi.fn().mockResolvedValue({ state: 'exited', exitCode: 0 }),
    } as unknown as DockerRunner & { inspect: ReturnType<typeof vi.fn> };
    const watcher = new DockerJobWatcher(docker);

    await expect(watcher.check('container-1')).resolves.toEqual({
      state: 'exited',
      exitCode: 0,
    });
    expect(docker.inspect).toHaveBeenCalledWith('container-1');
  });
});
