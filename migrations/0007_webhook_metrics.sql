-- Separate from paid_at because polling can settle a payment before its webhook.
alter table audits add column if not exists webhook_confirmed_at timestamptz;
