//#region node_modules/.nitro/vite/services/ssr/assets/report-vault.server-D8M7iHmx.js
var vault = /* @__PURE__ */ new Map();
var TTL_MS = 72e5;
function rememberGated(id, gated) {
	const now = Date.now();
	for (const [key, entry] of vault) if (now - entry.at > TTL_MS) vault.delete(key);
	vault.set(id, {
		at: now,
		gated
	});
}
function unlockGated(id) {
	if (!vault.has(id)) return {
		code: "REPORT_NOT_FOUND",
		message: "Отчёт не найден или устарел. Запустите проверку ещё раз."
	};
	return {
		code: "PAYMENT_REQUIRED",
		message: "Оплата ещё не подключена. Правки, ожидаемый лифт и анти-паттерны остаются закрытыми, пока нет подтверждённого платежа."
	};
}
//#endregion
export { unlockGated as n, rememberGated as t };
