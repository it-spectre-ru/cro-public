import { getSql } from "@/lib/db";
import type { GatedReport, PublicReport } from "@/lib/predict-types";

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

export async function markAuditPaid(input: {
  auditId: string;
  eventId: string;
  paymentId: string;
  amountCents: number;
  currency: string;
  email: string | null;
  transactionId: string | null;
}): Promise<"paid" | "missing"> {
  const sql = await getSql();
  const updated = await sql<{ id: string }>`
    update audits set
      is_paid = true,
      paid_at = coalesce(paid_at, now()),
      payment_id = coalesce(payment_id, ${input.paymentId}),
      amount_cents = coalesce(amount_cents, ${input.amountCents}),
      currency = coalesce(currency, ${input.currency}),
      customer_email = coalesce(customer_email, ${input.email}),
      transaction_id = coalesce(transaction_id, ${input.transactionId})
    where id = ${input.auditId}
    returning id
  `;
  await sql`
    insert into payment_events (event_id, audit_id)
    values (${input.eventId}, ${input.auditId})
    on conflict (event_id) do nothing
  `;
  return updated.length > 0 ? "paid" : "missing";
}
