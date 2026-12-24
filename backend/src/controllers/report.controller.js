import { getReportSummary } from '../services/report.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getReportSummaryHandler(req, res) {
  const summary = await getReportSummary(req.validated.query);
  return sendSuccess(res, { data: summary });
}
