import { n as unlockGated } from "./report-vault.server-D8M7iHmx.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/unlock-route.server-Bl6eOi_1.js
async function handleUnlockRequest(request) {
	let reportId = "";
	try {
		const body = await request.json();
		if (typeof body.report_id === "string") reportId = body.report_id;
	} catch {
		reportId = "";
	}
	const refusal = unlockGated(reportId);
	return Response.json({
		gated_report: null,
		error: {
			code: refusal.code,
			message: refusal.message
		}
	}, {
		status: refusal.code === "PAYMENT_REQUIRED" ? 403 : 404,
		headers: { "cache-control": "no-store" }
	});
}
//#endregion
export { handleUnlockRequest };
