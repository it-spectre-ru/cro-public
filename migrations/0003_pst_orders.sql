create table if not exists pst_orders (
  order_id text primary key,
  audit_id text not null references audits(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists pst_orders_audit_created_idx on pst_orders (audit_id, created_at desc);
