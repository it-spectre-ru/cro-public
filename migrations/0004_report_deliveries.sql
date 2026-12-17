create table report_deliveries (
  id uuid primary key,
  audit_id text not null references audits(id) on delete cascade,
  channel text not null check (channel in ('email', 'telegram')),
  slot integer not null check (slot between 1 and 3),
  recipient_hash text not null,
  recipient_ciphertext text,
  locale text not null check (locale in ('ru', 'en')),
  wants_reminder boolean not null,
  created_at timestamptz not null default now(),
  sending_until timestamptz not null default now(),
  sent_at timestamptz,
  reminder_at timestamptz,
  unique (audit_id, channel, slot),
  unique (audit_id, channel, recipient_hash)
);

create index report_deliveries_recipient_idx on report_deliveries (recipient_hash, created_at);
create index report_deliveries_reminder_idx on report_deliveries (reminder_at)
  where reminder_at is not null;
