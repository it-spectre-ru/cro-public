import {
  claimCheckout,
  releaseCheckout,
  recentPstOrders,
  savePstOrder,
  getAuditHeader,
  markAuditPaid,
  type AuditHeader,
} from "../reports/audits.server.ts";
import type { Locale } from "../../i18n/constants.ts";
import { createPstOrder, fetchPstOrder, paymentDetails, type Config } from "./pst-client.server.ts";
import { parsePstPublicOrderNotice } from "./payment-signature.ts";

const terminal = new Set(["expired", "failed", "cancelled", "canceled"]);
async function prepare(config: Config, audit: AuditHeader, email: string, locale: Locale) {
  const token = crypto.randomUUID();
  if (!(await claimCheckout(audit.id, token))) {
    return (await getAuditHeader(audit.id))?.isPaid ? { status: "paid" } : null;
  }
  try {
    for (const id of await recentPstOrders(audit.id)) {
      const order = await fetchPstOrder(config, id);
      // A failed lookup is not evidence that the invoice has expired.
      if (
        !order ||
        order.merchant_uuid !== config.merchantUuid ||
        (order.uuid && order.uuid !== id) ||
        typeof order.status !== "string"
      )
        throw new Error("Unverified PST order");
      const status = order.status.toLowerCase();
      if (terminal.has(status)) continue;
      if (status === "completed") {
        const result = parsePstPublicOrderNotice(order, id);
        if (
          !("notice" in result) ||
          result.notice.auditId !== audit.id ||
          result.notice.paymentId !== id
        )
          throw new Error("Invalid completed order");
        await markAuditPaid(result.notice);
        if (!(await getAuditHeader(audit.id))?.isPaid) throw new Error("Unconfirmed order");
        return { status: "paid" };
      }
      if (typeof order.expires_at === "string" && Date.parse(order.expires_at) <= Date.now())
        continue;
      return invoice(config, audit.id, id, status, order);
    }
    // A webhook may have settled the audit while checking old invoices.
    if ((await getAuditHeader(audit.id))?.isPaid) return { status: "paid" };
    const created = await createPstOrder(config, audit, email, locale);
    if (!created.id || !(await savePstOrder(audit.id, created.id)))
      throw new Error("PST order creation failed");
    const order = await fetchPstOrder(config, created.id);
    if (
      !order ||
      (order.uuid && order.uuid !== created.id) ||
      (order.merchant_uuid && order.merchant_uuid !== config.merchantUuid)
    )
      throw new Error("PST order unavailable");
    return invoice(config, audit.id, created.id, created.status, order);
  } finally {
    await releaseCheckout(audit.id, token);
  }
}

async function invoice(
  config: Config,
  auditId: string,
  id: string,
  status: string,
  order: Record<string, unknown>,
) {
  return {
    provider: "pst",
    payment_id: id,
    order_uuid: id,
    audit_id: auditId,
    status,
    ...(await paymentDetails(config, id, order)),
  };
}

const inflight = new Map<string, ReturnType<typeof prepare>>();
export function checkout(config: Config, audit: AuditHeader, email: string, locale: Locale) {
  const current = inflight.get(audit.id);
  if (current) return current;
  const job = prepare(config, audit, email, locale).finally(() => inflight.delete(audit.id));
  inflight.set(audit.id, job);
  return job;
}
