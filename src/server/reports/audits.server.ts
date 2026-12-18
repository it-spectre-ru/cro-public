import { getSql } from "../../lib/db.ts";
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
      gated_report = excluded.gated_report,
      created_at = now()
    where not audits.is_paid
  `;
  await maintainAudits();
}

export type AuditHeader = Pick<StoredAudit, "id" | "targetUrl" | "isPaid"> & {
  locale: string | null;
};

export async function getAuditHeader(id: string): Promise<AuditHeader | null> {
  const sql = await getSql();
  const [row] = await sql<AuditHeader>`
    select id, target_url as "targetUrl", is_paid as "isPaid", public_report->>'locale' as locale
    from audits where id = ${id}
  `;
  return row ?? null;
}

export type StatusAudit = Pick<StoredAudit, "id" | "targetUrl" | "publicReport"> &
  ({ isPaid: false; gated: null } | { isPaid: true; gated: GatedReport });

export async function getStatusAudit(id: string): Promise<StatusAudit | null> {
  const sql = await getSql();
  const [row] = await sql<
    Pick<AuditRow, "id" | "target_url" | "public_report" | "is_paid"> & {
      gated_report: AuditRow["gated_report"] | null;
    }
  >`
    select id, target_url, public_report, is_paid,
      case when is_paid then gated_report end as gated_report
    from audits where id = ${id}
  `;
  if (!row) return null;
  const overview = {
    id: row.id,
    targetUrl: row.target_url,
    publicReport: asJson<PublicReport>(row.public_report),
  };
  if (!row.is_paid) return { ...overview, isPaid: false, gated: null };
  if (!row.gated_report) throw new Error("Missing paid report");
  return { ...overview, isPaid: true, gated: asJson<GatedReport>(row.gated_report) };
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

export async function hasPstOrder(
  auditId: string,
  orderId: string,
  unpaidOnly = false,
): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql`
    select 1 from pst_orders o join audits a on a.id = o.audit_id
    where o.order_id = ${orderId} and o.audit_id = ${auditId}
      and (not ${unpaidOnly}::boolean or not a.is_paid)
  `;
  return rows.length > 0;
}

export async function recentPstOrders(auditId: string): Promise<string[]> {
  const sql = await getSql();
  const rows = await sql<{ order_id: string }>`
    select order_id from pst_orders where audit_id = ${auditId} order by created_at desc limit 5
  `;
  return rows.map(({ order_id }) => order_id);
}

// A signed webhook without a UUID can refer to any previously issued invoice.
// Use a stable cursor instead of a fixed limit or an unbounded Promise.all.
export async function* pstOrderBatches(auditId: string) {
  const sql = await getSql();
  const batchSize = 5;
  let before: string | null = null;
  while (true) {
    const rows: { order_id: string }[] = await sql<{ order_id: string }>`
      select order_id from pst_orders
      where audit_id = ${auditId} and (${before}::text is null or order_id < ${before})
      order by order_id desc limit ${batchSize}
    `;
    if (!rows.length) return;
    yield rows.map((row) => row.order_id);
    if (rows.length < batchSize) return;
    before = rows[rows.length - 1].order_id;
  }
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

let nextCleanup = 0;

// Run on audit traffic and the reminder cron. A failed cleanup must not fail a save.
export async function maintainAudits() {
  const now = Date.now();
  if (now < nextCleanup) return;
  nextCleanup = now + 60 * 60 * 1000;
  try {
    const days = Number(process.env.AUDIT_RETENTION_DAYS ?? 30);
    if (!Number.isSafeInteger(days) || days < 1 || days > 36500) return;
    const sql = await getSql();
    await sql`
     with expired as (
       select a.id from audits a
       where not a.is_paid and a.payment_id is null
         and a.created_at < now() - ${days}::integer * interval '1 day'
         and (a.checkout_until is null or a.checkout_until<=now())
         and not exists(select 1 from pst_orders o where o.audit_id=a.id)
         and not exists(select 1 from payment_events e where e.audit_id=a.id)
         and not exists(select 1 from report_deliveries d where d.audit_id=a.id
           and (d.reminder_at is not null or d.sending_until>now() or d.created_at>now()-interval '7 days'))
       order by a.created_at limit 100 for update of a skip locked
     )
     delete from audits a using expired where a.id=expired.id and not a.is_paid
   `;
  } catch (error) {
    console.error("[audit] cleanup failed", error);
  }
}

// One claim per paid audit across retries, workers and concurrent webhook deliveries.
export async function confirmWebhookMetrics(auditId: string, orderId: string | null) {
  const sql = await getSql();
  const [row] = await sql<{ paid_ms: string }>`
    update audits a set webhook_confirmed_at = now()
    from pst_orders o
    where a.id = ${auditId} and a.is_paid and a.webhook_confirmed_at is null
      and o.audit_id = a.id and o.order_id = a.payment_id
      and (${orderId}::text is null or o.order_id = ${orderId})
    returning (extract(epoch from a.paid_at) * 1000)::bigint as paid_ms
  `;
  return row ? Number(row.paid_ms) : null;
}
