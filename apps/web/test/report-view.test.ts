import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { createEvent } from 'h3';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fixtures: false,
  requireIdentity: vi.fn(),
  requireRole: vi.fn(),
  callOrchestrator: vi.fn(),
}));
vi.mock('../server/utils/org-request', async (original) => ({
  ...(await original<typeof import('../server/utils/org-request')>()),
  fixturesAnswer: () => mocks.fixtures,
}));
vi.mock('../server/utils/session', () => ({
  requireIdentity: mocks.requireIdentity,
  requireRole: mocks.requireRole,
}));
vi.mock('../server/utils/orchestrator', () => ({ callOrchestrator: mocks.callOrchestrator }));
import view from '../server/api/v1/report/pdf/[reportId]/view.get';
import { FIXTURE_SCAN_ID } from '../server/utils/fixtures/findings';
import { FIXTURE_REPORT_ID, fixtureReportViewModel } from '../server/utils/fixtures/reports';
import { getFixtureScan } from '../server/utils/fixtures/scans';

function event(reportId = 'report-id') {
  const request = new IncomingMessage(new Socket());
  request.url = `/api/v1/report/pdf/${reportId}/view`;
  const result = createEvent(request, new ServerResponse(request));
  result.context.params = { reportId };
  return result;
}

function validSectionModel() {
  return { data: fixtureReportViewModel(getFixtureScan(FIXTURE_SCAN_ID)) };
}

function validLegacyModel() {
  const section = validSectionModel().data;
  return {
    data: {
      report: section.report,
      organization: section.organization,
      scan: section.scan,
      topFindings: [],
      methodology: {
        scoringVersion: '1.0.0',
        rulePackVersion: '2026.10.1',
        summary: 'Weighted mean of assessed sections.',
      },
      coverageBanners: [],
      disclaimer: 'A technical aid, not legal advice.',
      generatedAt: section.generatedAt,
    },
  };
}

beforeEach(() => {
  mocks.fixtures = false;
  vi.clearAllMocks();
});

describe('report view endpoint', () => {
  it('reads an existing report for viewers without reserving a report', async () => {
    const model = validSectionModel();
    mocks.callOrchestrator.mockResolvedValue(model);
    const request = event();

    expect(await view(request)).toEqual(model);
    expect(mocks.requireIdentity).toHaveBeenCalledWith(request);
    expect(mocks.requireRole).not.toHaveBeenCalled();
    expect(mocks.callOrchestrator).toHaveBeenCalledTimes(1);
    expect(mocks.callOrchestrator).toHaveBeenCalledWith(request, {
      method: 'GET',
      path: '/internal/v1/reports/report-id/view-model',
    });
  });

  it('accepts the legacy finding-based read model', async () => {
    const model = validLegacyModel();
    mocks.callOrchestrator.mockResolvedValue(model);

    expect(await view(event())).toEqual(model);
  });

  it('fails closed when the orchestrator returns an unexpected field', async () => {
    const model = validSectionModel();
    mocks.callOrchestrator.mockResolvedValue({
      data: { ...model.data, unexpected: 'not part of the contract' },
    });

    await expect(view(event())).rejects.toMatchObject({
      statusCode: 503,
      data: { error: { code: 'UPSTREAM_UNAVAILABLE' } },
    });
  });

  it('fails closed when a required field is missing', async () => {
    const model = validLegacyModel();
    const { disclaimer: _disclaimer, ...withoutDisclaimer } = model.data;
    mocks.callOrchestrator.mockResolvedValue({ data: withoutDisclaimer });

    await expect(view(event())).rejects.toMatchObject({
      statusCode: 503,
      data: { error: { code: 'UPSTREAM_UNAVAILABLE' } },
    });
  });

  it('answers 404 NOT_FOUND for an unknown report id without reserving a report', async () => {
    mocks.callOrchestrator.mockRejectedValue({
      data: { error: { code: 'NOT_FOUND', message: 'Report not found.' } },
    });
    const request = event('unknown-report');
    await expect(view(request)).rejects.toMatchObject({
      statusCode: 404,
      data: { error: { code: 'NOT_FOUND', message: 'Report not found.' } },
    });
    expect(mocks.callOrchestrator).toHaveBeenCalledTimes(1);
    expect(mocks.callOrchestrator).toHaveBeenCalledWith(request, {
      method: 'GET',
      path: '/internal/v1/reports/unknown-report/view-model',
    });
  });

  it('propagates non-not-found upstream failures unchanged', async () => {
    const failure = { data: { error: { code: 'FORBIDDEN', message: 'Denied.' } } };
    mocks.callOrchestrator.mockRejectedValue(failure);

    await expect(view(event())).rejects.toBe(failure);
    expect(mocks.callOrchestrator).toHaveBeenCalledTimes(1);
  });

  it('keeps fixture-mode previews read-only', async () => {
    mocks.fixtures = true;
    const result = await view(event(FIXTURE_REPORT_ID));

    expect(result).toMatchObject({ data: { report: { id: FIXTURE_REPORT_ID } } });
    expect(mocks.requireIdentity).not.toHaveBeenCalled();
    expect(mocks.callOrchestrator).not.toHaveBeenCalled();
  });
});
