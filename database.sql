-- Supply Exchange - database schema (PostgreSQL / Supabase).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- The server (Node.js) is the ONLY client of this table. The browser never talks to it.

create table if not exists public.customers (
  id         bigint generated always as identity primary key,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 80),
  last_name  text not null check (char_length(btrim(last_name))  between 1 and 80)
);

create index if not exists customers_name_idx on public.customers (lower(last_name), lower(first_name));

-- Row Level Security: on, with explicit policies for the key the server uses.
alter table public.customers enable row level security;

drop policy if exists "server can read customers"   on public.customers;
drop policy if exists "server can create customers" on public.customers;
drop policy if exists "server can update customers" on public.customers;
drop policy if exists "server can delete customers" on public.customers;

create policy "server can read customers"   on public.customers for select to anon using (true);
create policy "server can create customers" on public.customers for insert to anon with check (true);
create policy "server can update customers" on public.customers for update to anon using (true) with check (true);
create policy "server can delete customers" on public.customers for delete to anon using (true);

grant select, insert, update, delete on public.customers to anon;

-- Sample data (only when the table is empty).
insert into public.customers (first_name, last_name)
select * from (values
  ('Aziza', 'Karimova'), ('Jan', 'Kowalski'), ('Maria', 'Nowak'), ('Timur', 'Rakhimov')
) as v(first_name, last_name)
where not exists (select 1 from public.customers);
