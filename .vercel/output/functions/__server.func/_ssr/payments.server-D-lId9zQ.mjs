import { n as markAuditPaid, t as getAudit } from "./audits.server-D0XR5bYx.mjs";
import { createHmac, timingSafeEqual } from "node:crypto";
//#region node_modules/.nitro/vite/services/ssr/assets/payments.server-D-lId9zQ.js
function env(key) {
	return process.env[key]?.trim() || void 0;
}
var PRO_AMOUNT_CENTS = 1900;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isAuditId(value) {
	return UUID.test(value);
}
function hmacHex(secret, payload) {
	return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}
function safeEqual(left, right) {
	const a = Buffer.from(left);
	const b = Buffer.from(right);
	if (a.length !== b.length || a.length === 0) return false;
	return timingSafeEqual(a, b);
}
function verifyGenericSignature(rawBody, header, secret) {
	if (!header) return false;
	return safeEqual(header.trim().toLowerCase().replace(/^sha256=/, ""), hmacHex(secret, rawBody));
}
function verifyStripeSignature(rawBody, header, secret, now = Date.now()) {
	if (!header) return false;
	const parts = header.split(",").map((part) => part.trim());
	const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
	const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
	if (!timestamp || signatures.length === 0) return false;
	const seconds = Number(timestamp);
	if (!Number.isFinite(seconds) || Math.abs(now / 1e3 - seconds) > 300) return false;
	const expected = hmacHex(secret, `${timestamp}.${rawBody}`);
	return signatures.some((signature) => safeEqual(signature, expected));
}
function asRecord(value) {
	return value && typeof value === "object" ? value : null;
}
function asString(value) {
	return typeof value === "string" && value.trim() ? value.trim() : null;
}
function moneyOk(amountCents, currency) {
	return amountCents === 1900 && currency.toLowerCase() === "usd";
}
function readPaidNotice(rawBody) {
	let parsed;
	try {
		parsed = JSON.parse(rawBody);
	} catch {
		return { error: "Тело вебхука не JSON." };
	}
	const body = asRecord(parsed);
	if (!body) return { error: "Тело вебхука не объект." };
	const stripeType = asString(body.type);
	if (stripeType) {
		if (stripeType !== "checkout.session.completed") return { ignore: true };
		const session = asRecord(asRecord(body.data)?.object);
		if (!session) return { error: "В событии нет сессии оплаты." };
		if (asString(session.payment_status) !== "paid") return { ignore: true };
		const auditId = asString(asRecord(session.metadata)?.audit_id) ?? asString(session.client_reference_id);
		const amount = typeof session.amount_total === "number" ? session.amount_total : NaN;
		const currency = asString(session.currency) ?? "";
		if (!auditId || !isAuditId(auditId)) return { error: "В оплате нет audit_id." };
		if (!moneyOk(amount, currency)) return { error: "Сумма платежа не совпадает с Pro-аудитом." };
		const eventId = asString(body.id);
		const paymentId = asString(session.id);
		if (!eventId || !paymentId) return { error: "В событии нет идентификатора." };
		const details = asRecord(session.customer_details);
		return { notice: {
			eventId,
			auditId,
			paymentId,
			amountCents: amount,
			currency: currency.toLowerCase(),
			email: asString(details?.email) ?? asString(session.customer_email),
			transactionId: asString(session.payment_intent)
		} };
	}
	const event = asString(body.event);
	if (event !== "payment.success" && event !== "payment.succeeded") return { ignore: true };
	const auditId = asString(body.audit_id);
	const paymentId = asString(body.payment_id) ?? asString(body.transaction_id);
	const currency = asString(body.currency) ?? "";
	const rawAmount = typeof body.amount === "number" ? body.amount : NaN;
	const amountCents = rawAmount === 19 ? 1900 : rawAmount;
	if (!auditId || !isAuditId(auditId) || !paymentId) return { error: "В оплате нет audit_id или payment_id." };
	if (!moneyOk(amountCents, currency)) return { error: "Сумма платежа не совпадает с Pro-аудитом." };
	return { notice: {
		eventId: asString(body.event_id) ?? paymentId,
		auditId,
		paymentId,
		amountCents,
		currency: currency.toLowerCase(),
		email: asString(body.email) ?? asString(body.customer_email),
		transactionId: asString(body.transaction_id)
	} };
}
function toProReport(publicReport, gated) {
	const formulas = gated.fixes.map((fix) => fix.pattern.trim()).filter((line) => line.length > 0).slice(0, 4);
	const bans = [...gated.antipatterns, ...gated.fixes.map((fix) => fix.do_not.trim()).filter((line) => line.length > 0).map((line) => `Не делать: ${line}`)].slice(0, 6);
	return {
		unlocked_potential_cr: publicReport.range_high,
		action_items: gated.fixes.slice(0, 3).map((fix) => ({
			title: fix.change,
			action: fix.pattern || fix.change,
			expected_lift: fix.expected_lift
		})),
		anti_patterns: bans,
		ready_copy_formulas: formulas
	};
}
function publicAudit(audit) {
	return {
		audit_id: audit.id,
		target_url: audit.targetUrl,
		is_paid: audit.isPaid,
		free_report: audit.publicReport,
		pro_report: audit.isPaid ? toProReport(audit.publicReport, audit.gated) : null
	};
}
function originOf(request) {
	const url = new URL(request.url);
	return `${request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "")}://${request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || url.host}`;
}
async function handleCreateCheckout(request) {
	let body;
	try {
		body = await request.json();
	} catch {
		return Response.json({ error: {
			code: "BAD_REQUEST",
			message: "Нужен JSON с audit_id."
		} }, { status: 400 });
	}
	const auditId = typeof body.audit_id === "string" ? body.audit_id : "";
	if (!isAuditId(auditId)) return Response.json({ error: {
		code: "BAD_REQUEST",
		message: "Некорректный audit_id."
	} }, { status: 400 });
	const audit = await getAudit(auditId);
	if (!audit) return Response.json({ error: {
		code: "REPORT_NOT_FOUND",
		message: "Отчёт не найден или устарел. Запустите проверку ещё раз."
	} }, { status: 404 });
	if (typeof body.target_url === "string" && body.target_url.trim() && body.target_url.trim() !== audit.targetUrl) return Response.json({ error: {
		code: "BAD_REQUEST",
		message: "Адрес страницы не совпадает с отчётом."
	} }, { status: 400 });
	const email = typeof body.customer_email === "string" ? body.customer_email.trim() : "";
	if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: {
		code: "BAD_REQUEST",
		message: "Почта указана неверно."
	} }, { status: 400 });
	if (audit.isPaid) {
		const back = `${originOf(request)}/?payment=success&audit_id=${encodeURIComponent(audit.id)}`;
		return Response.json({
			payment_id: audit.paymentId ?? `pay_${audit.id}`,
			checkout_url: back,
			status: "paid"
		});
	}
	const secret = env("STRIPE_SECRET_KEY");
	if (!secret) return Response.json({ error: {
		code: "PAYMENT_NOT_CONFIGURED",
		message: "Платёжный шлюз ещё не настроен. Карту не списываем, отчёт остаётся закрытым."
	} }, { status: 503 });
	const origin = originOf(request);
	const paymentId = `pay_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
	const form = new URLSearchParams();
	form.set("mode", "payment");
	form.set("success_url", `${origin}/?payment=success&audit_id=${encodeURIComponent(audit.id)}`);
	form.set("cancel_url", `${origin}/?payment=cancel&audit_id=${encodeURIComponent(audit.id)}`);
	form.set("client_reference_id", audit.id);
	form.set("metadata[audit_id]", audit.id);
	form.set("metadata[target_url]", audit.targetUrl.slice(0, 500));
	form.set("metadata[payment_id]", paymentId);
	form.set("line_items[0][quantity]", "1");
	form.set("line_items[0][price_data][currency]", "usd");
	form.set("line_items[0][price_data][unit_amount]", String(PRO_AMOUNT_CENTS));
	form.set("line_items[0][price_data][product_data][name]", "Pro-аудит");
	if (email) form.set("customer_email", email);
	const stripe = await fetch("https://api.stripe.com/v1/checkout/sessions", {
		method: "POST",
		headers: {
			authorization: `Bearer ${secret}`,
			"content-type": "application/x-www-form-urlencoded"
		},
		body: form
	});
	const payload = await stripe.json();
	if (!stripe.ok || !payload.url || !payload.url.startsWith("https://")) {
		console.error("[payment] stripe checkout failed", stripe.status);
		return Response.json({ error: {
			code: "PAYMENT_UPSTREAM",
			message: "Платёжная страница не открылась. Деньги не списаны."
		} }, { status: 502 });
	}
	return Response.json({
		payment_id: paymentId,
		checkout_url: payload.url,
		status: "pending"
	});
}
async function handlePaymentWebhook(request) {
	const raw = await request.text();
	if (raw.length > 1e6) return Response.json({ error: {
		code: "BAD_REQUEST",
		message: "Слишком большое тело."
	} }, { status: 413 });
	const stripeSecret = env("STRIPE_WEBHOOK_SECRET");
	const genericSecret = env("PAYMENT_WEBHOOK_SECRET") ?? stripeSecret;
	const stripeHeader = request.headers.get("stripe-signature");
	const genericHeader = request.headers.get("x-signature") ?? request.headers.get("x-payment-signature");
	let trusted = false;
	if (stripeHeader) {
		if (!stripeSecret) return Response.json({ error: {
			code: "PAYMENT_NOT_CONFIGURED",
			message: "Секрет вебхука не задан."
		} }, { status: 503 });
		trusted = verifyStripeSignature(raw, stripeHeader, stripeSecret);
	} else if (genericHeader) {
		if (!genericSecret) return Response.json({ error: {
			code: "PAYMENT_NOT_CONFIGURED",
			message: "Секрет вебхука не задан."
		} }, { status: 503 });
		trusted = verifyGenericSignature(raw, genericHeader, genericSecret);
	}
	if (!trusted) return Response.json({ error: {
		code: "BAD_SIGNATURE",
		message: "Подпись вебхука не сошлась."
	} }, { status: 401 });
	const parsed = readPaidNotice(raw);
	if ("ignore" in parsed) return Response.json({
		received: true,
		applied: false
	});
	if ("error" in parsed) return Response.json({ error: {
		code: "BAD_REQUEST",
		message: parsed.error
	} }, { status: 400 });
	if (await markAuditPaid(parsed.notice) === "missing") return Response.json({ error: {
		code: "REPORT_NOT_FOUND",
		message: "Отчёт для этого платежа не найден."
	} }, { status: 404 });
	return Response.json({
		received: true,
		applied: true
	});
}
async function handleAuditStatus(auditId) {
	if (!isAuditId(auditId)) return Response.json({ error: {
		code: "BAD_REQUEST",
		message: "Некорректный audit_id."
	} }, { status: 400 });
	const audit = await getAudit(auditId);
	if (!audit) return Response.json({ error: {
		code: "REPORT_NOT_FOUND",
		message: "Отчёт не найден или устарел. Запустите проверку ещё раз."
	} }, {
		status: 404,
		headers: { "cache-control": "no-store" }
	});
	return Response.json(publicAudit(audit), { headers: { "cache-control": "no-store" } });
}
//#endregion
export { handleAuditStatus, handleCreateCheckout, handlePaymentWebhook };
