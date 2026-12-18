-- Serialize PST order creation across workers without holding a connection during HTTP.
alter table audits add column if not exists checkout_token uuid;
alter table audits add column if not exists checkout_until timestamptz;
