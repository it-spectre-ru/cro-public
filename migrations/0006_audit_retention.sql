create index if not exists audits_unpaid_created_idx on audits (created_at)
  where not is_paid and payment_id is null;
create index if not exists payment_events_audit_idx on payment_events (audit_id);
create index if not exists pst_orders_audit_order_idx on pst_orders (audit_id, order_id);
