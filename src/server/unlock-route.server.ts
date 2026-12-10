import { unlockGated } from "./report-vault.server.ts";

export async function handleUnlockRequest(request: Request): Promise<Response> {
  let reportId = "";
  try {
    const body = (await request.json()) as { report_id?: unknown };
    if (typeof body.report_id === "string") reportId = body.report_id;
  } catch {
    reportId = "";
  }
  const refusal = unlockGated(reportId);
  return Response.json(
    { gated_report: null, error: { code: refusal.code, message: refusal.message } },
    { status: refusal.code === "PAYMENT_REQUIRED" ? 403 : 404, headers: { "cache-control": "no-store" } },
  );
}
