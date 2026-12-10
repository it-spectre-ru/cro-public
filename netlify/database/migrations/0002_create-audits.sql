create table if not exists audits (
  id text primary key,
  target_url text not null,
  public_report jsonb not null,
  gated_report jsonb not null,
  is_paid boolean not null default false,
  paid_at timestamptz,
  payment_id text,
  amount_cents integer,
  currency text,
  customer_email text,
  transaction_id text,
  created_at timestamptz not null default now()
);

create table if not exists payment_events (
  event_id text primary key,
  audit_id text,
  received_at timestamptz not null default now()
);
