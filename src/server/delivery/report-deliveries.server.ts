import { record, traceId } from "../metrics.server.ts";
import { randomUUID } from "node:crypto";
import { getSql } from "@/lib/db";
import type { Locale } from "@/i18n/constants";

export type Delivery = {
  id: string;
  audit_id: string;
  channel: "email" | "telegram";
  locale: Locale;
  recipient_ciphertext: string;
  wants_reminder: boolean;
};

type DeliveryInput = Pick<Delivery, "channel" | "locale" | "wants_reminder"> & {
  auditId: string;
  recipientHash: string;
  ciphertext: string;
};

export async function beginDelivery(input: DeliveryInput) {
  const sql = await getSql();
  const { auditId, channel, recipientHash, ciphertext, locale, wants_reminder } = input;
  const [delivery] = await sql<Delivery>`
    insert into report_deliveries
      (id, audit_id, channel, slot, recipient_hash, recipient_ciphertext, locale, wants_reminder, sending_until)
    select ${randomUUID()}::uuid, ${auditId}, ${channel}, slot, ${recipientHash},
      ${ciphertext}, ${locale}, ${wants_reminder}, now() + interval '30 seconds'
    from generate_series(1, 3) as candidates(slot)
    where not exists (
      select 1 from report_deliveries as d
      where d.audit_id = ${auditId} and d.channel = ${channel} and
        (d.slot = candidates.slot or d.recipient_hash = ${recipientHash})
    ) and (
      select count(*) from report_deliveries
      where recipient_hash = ${recipientHash} and created_at > now() - interval '1 day'
    ) < 3
    order by slot limit 1
    on conflict do nothing
    returning id, audit_id, channel, locale, recipient_ciphertext, wants_reminder
  `;
  if (delivery) return { status: "send", delivery } as const;

  // Only email has provider-side idempotency for retrying an ambiguous send.
  if (channel === "email") {
    const [retry] = await sql<Delivery>`
      update report_deliveries set sending_until = now() + interval '30 seconds'
      where audit_id = ${auditId} and channel = ${channel} and recipient_hash = ${recipientHash}
        and sent_at is null and recipient_ciphertext is not null and sending_until <= now()
        and created_at > now() - interval '23 hours'
      returning id, audit_id, channel, locale, recipient_ciphertext, wants_reminder
    `;
    if (retry) return { status: "send", delivery: retry } as const;
  }
  const [existing] = await sql<{ sent: boolean; reminder: boolean }>`
    select sent_at is not null as sent, reminder_at is not null as reminder
    from report_deliveries
    where audit_id = ${auditId} and channel = ${channel} and recipient_hash = ${recipientHash}
  `;
  return existing?.sent
    ? ({ status: "sent", reminder: existing.reminder } as const)
    : ({ status: existing ? "retry" : "limited" } as const);
}

export async function completeDelivery(delivery: Delivery, reminder: boolean) {
  const sql = await getSql();
  const [saved] = await sql<{ reminder: boolean }>`
    update report_deliveries
    set sent_at = now(),
      reminder_at = case when ${reminder} and recipient_ciphertext is not null then now() + interval '24 hours' end,
      recipient_ciphertext = case when ${reminder} then recipient_ciphertext end
    where id = ${delivery.id}::uuid
    returning reminder_at is not null as reminder
  `;
  return saved?.reminder ?? false;
}

export async function cancelReportReminder(id: string) {
  const sql = await getSql();
  const [row] = await sql<{ audit_id: string; channel: string }>`
    update report_deliveries set reminder_at = null, recipient_ciphertext = null
    where id = ${id}::uuid and wants_reminder and recipient_ciphertext is not null
    returning audit_id, channel
  `;
  if (row) record("reminder_cancelled", { trace_id: traceId(row.audit_id), channel: row.channel });
}

export async function claimReportReminders(): Promise<Delivery[]> {
  const sql = await getSql();
  await sql`
    delete from report_deliveries where created_at < now() - interval '7 days'
  `;
  await sql`
    update report_deliveries as d set reminder_at = null, recipient_ciphertext = null
    from audits as a
    where a.id = d.audit_id and d.recipient_ciphertext is not null and (
      (d.reminder_at is not null and (a.is_paid or d.reminder_at < now() - interval '2 days'))
      or (d.sent_at is null and d.created_at < now() - interval '1 day')
    )
  `;
  // Consume each reminder with one atomic claim. Telegram doesn't offer an
  // idempotent send API, so an ambiguous provider outcome must not be replayed.
  return sql<Delivery>`
    with due as (
      select d.* from report_deliveries as d join audits as a on a.id = d.audit_id
      where not a.is_paid and d.reminder_at <= now() and d.recipient_ciphertext is not null
      order by d.reminder_at limit 5 for update of d skip locked
    )
    update report_deliveries as d set reminder_at = null, recipient_ciphertext = null
    from due where d.id = due.id
    returning due.id, due.audit_id, due.channel, due.locale, due.recipient_ciphertext, due.wants_reminder
  `;
}
