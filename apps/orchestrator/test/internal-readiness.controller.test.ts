import { describe, expect, it, vi } from 'vitest';
import { InternalReadinessController } from '../src/modules/readiness/internal-readiness.controller.js';
import type { ReadinessReadService } from '../src/modules/readiness/readiness-read.service.js';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const SCAN_ID = '88888888-8888-4888-8888-888888888888';

function make() {
  const service = {
    inventory: vi.fn().mockResolvedValue({ version: 'inventory-1.1.0', signals: [] }),
    gaps: vi.fn().mockResolvedValue([{ controlCode: 'DPDPA-8.4-SECRET-01' }]),
    fixPlan: vi.fn().mockResolvedValue({ steps: [] }),
  };
  const controller = new InternalReadinessController(service as unknown as ReadinessReadService);
  return { controller, service };
}

describe('InternalReadinessController', () => {
  it('resolves the inventory payload before returning it', async () => {
    const { controller, service } = make();

    await expect(controller.inventory(ORG_ID, SCAN_ID)).resolves.toEqual({
      data: { version: 'inventory-1.1.0', signals: [] },
    });
    expect(service.inventory).toHaveBeenCalledWith(ORG_ID, SCAN_ID);
  });

  it('resolves the gaps payload before returning it', async () => {
    const { controller } = make();

    await expect(controller.gaps(ORG_ID, SCAN_ID)).resolves.toEqual({
      data: [{ controlCode: 'DPDPA-8.4-SECRET-01' }],
    });
  });

  it('resolves the fix-plan payload before returning it', async () => {
    const { controller } = make();

    await expect(controller.fixPlan(ORG_ID, SCAN_ID)).resolves.toEqual({
      data: { steps: [] },
    });
  });
});
