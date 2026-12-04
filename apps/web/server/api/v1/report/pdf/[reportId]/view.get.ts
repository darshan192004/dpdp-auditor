import { defineEventHandler, getQuery, getRouterParam, type H3Event } from 'h3';
import { reportReadModelSchema } from '@dpdpa/contracts';
import { apiError } from '../../../../../utils/api-error';
import { callOrchestrator } from '../../../../../utils/orchestrator';
import { fixtureReportViewModel } from '../../../../../utils/fixtures/reports';
import { getFixtureScan } from '../../../../../utils/fixtures/scans';
import { FIXTURE_SCAN_ID } from '../../../../../utils/fixtures/findings';
import { fixturesAnswer } from '../../../../../utils/org-request';
import { requireIdentity } from '../../../../../utils/session';

/**
 * Validate the report read model at the trust boundary. Both report shapes are
 * strict, so a producer that adds, renames, or drops a field fails closed here
 * instead of reaching the renderer with a partially understood payload.
 */
function parseReport(event: H3Event, payload: unknown) {
  const result = reportReadModelSchema.safeParse(payload);
  if (!result.success) {
    apiError(event, 503, 'UPSTREAM_UNAVAILABLE', 'The report could not be loaded.');
  }
  return result.data;
}

/**
 * GET /api/v1/report/pdf/:reportId/view - docs/api.md 10.6.
 * Report view model for the accessible HTML preview. Role: viewer+.
 *
 * Reading is side-effect free: an unknown report id answers 404. Clients
 * reserve a report for a scan with POST /api/v1/report/pdf (auditor+), which
 * reuses an unexpired report for the same scan and template.
 */
export default defineEventHandler(async (event) => {
  const reportId = getRouterParam(event, 'reportId');
  if (fixturesAnswer(event)) {
    const scanId = getQuery(event).scanId;
    const scan = getFixtureScan(typeof scanId === 'string' ? scanId : FIXTURE_SCAN_ID);
    return { data: parseReport(event, fixtureReportViewModel(scan)) };
  }

  requireIdentity(event);
  try {
    const response = await callOrchestrator<{ data: unknown }>(event, {
      method: 'GET',
      path: `/internal/v1/reports/${reportId}/view-model`,
    });
    return { data: parseReport(event, response?.data) };
  } catch (cause) {
    const error = (cause as { data?: { error?: { code?: string; message?: string } } })?.data
      ?.error;
    if (error?.code !== 'NOT_FOUND') throw cause;
    apiError(event, 404, 'NOT_FOUND', error.message ?? 'The report was not found.');
    return;
  }
});
