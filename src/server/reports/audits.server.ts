import { getSql } from "@/lib/db";
import type { GatedReport, PublicReport } from "@/lib/predict-types";
import type { PaidNotice } from "../payments/payment-signature.ts";

export type StoredAudit = {
  id: string;
  targetUrl: string;
  publicReport: PublicReport;
  gated: GatedReport;
  isPaid: boolean;
  paymentId: string | null;
  amountCents: number | null;
  currency: string | null;
  customerEmail: string | null;
  transactionId: string | null;
};

type AuditRow = {
  id: string;
  target_url: string;
  public_report: PublicReport | string;
  gated_report: GatedReport | string;
  is_paid: boolean;
  payment_id: string | null;
  amount_cents: number | null;
  currency: string | null;
  customer_email: string | null;
  transaction_id: string | null;
};

function asJson<T>(value: T | string): T {
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapRow(row: AuditRow): StoredAudit {
  return {
    id: row.id,
    targetUrl: row.target_url,
    publicReport: asJson(row.public_report),
    gated: asJson(row.gated_report),
    isPaid: row.is_paid === true,
    paymentId: row.payment_id,
    amountCents: row.amount_cents,
    currency: row.currency,
    customerEmail: row.customer_email,
    transactionId: row.transaction_id,
  };
}

export async function saveAudit(input: {
  id: string;
  targetUrl: string;
  publicReport: PublicReport;
  gated: GatedReport;
}): Promise<void> {
  const sql = await getSql();
  await sql`
    insert into audits (id, target_url, public_report, gated_report)
    values (${input.id}, ${input.targetUrl}, ${JSON.stringify(input.publicReport)}::jsonb, ${JSON.stringify(input.gated)}::jsonb)
    on conflict (id) do update set
      target_url = excluded.target_url,
      public_report = excluded.public_report,
      gated_report = case when audits.is_paid then audits.gated_report else excluded.gated_report end
  `;
}

export async function getAudit(id: string): Promise<StoredAudit | null> {
  const sql = await getSql();
  const rows = await sql<AuditRow>`
    select id, target_url, public_report, gated_report, is_paid, payment_id, amount_cents, currency, customer_email, transaction_id
    from audits
    where id = ${id}
  `;
  const row = rows[0];
  return row ? mapRow(row) : null;
}

export async function savePstOrder(auditId: string, orderId: string): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql<{ order_id: string }>`
    insert into pst_orders (order_id, audit_id) values (${orderId}, ${auditId})
    on conflict (order_id) do update set audit_id = excluded.audit_id
    where pst_orders.audit_id = excluded.audit_id
    returning order_id
  `;
  return rows.length > 0;
}

export async function hasPstOrder(auditId: string, orderId: string): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql`select 1 from pst_orders where order_id = ${orderId} and audit_id = ${auditId}`;
  return rows.length > 0;
}

export async function recentPstOrders(auditId: string): Promise<string[]> {
  const sql = await getSql();
  const rows = await sql<{ order_id: string }>`
    select order_id from pst_orders where audit_id = ${auditId} order by created_at desc limit 5
  `;
  return rows.map(({ order_id }) => order_id);
}

export async function markAuditPaid(input: PaidNotice): Promise<boolean> {
  const sql = await getSql();
  const updated = await sql<{ id: string }>`
    with recorded_event as (
      insert into payment_events (event_id, audit_id)
      select ${input.eventId}, audit_id from pst_orders
      where order_id = ${input.paymentId} and audit_id = ${input.auditId}
      on conflict (event_id) do nothing
      returning audit_id
    )
    update audits set
      is_paid = true,
      paid_at = now(),
      payment_id = ${input.paymentId},
      amount_cents = ${input.amountCents},
      currency = ${input.currency},
      customer_email = ${input.email},
      transaction_id = ${input.transactionId}
    from recorded_event
    where audits.id = recorded_event.audit_id and not audits.is_paid
    returning audits.id
  `;
  return updated.length > 0;
}

export async function claimCheckout(auditId: string, token: string) {
  const sql = await getSql();
  const rows = await sql`
    update audits set checkout_token = ${token}, checkout_until = now() + interval '2 minutes'
    where id = ${auditId} and not is_paid and (checkout_until is null or checkout_until <= now())
    returning id
  `;
  return rows.length === 1;
}

export async function releaseCheckout(auditId: string, token: string) {
  const sql = await getSql();
  await sql`update audits set checkout_token = null, checkout_until = null
    where id = ${auditId} and checkout_token = ${token}`;
}
