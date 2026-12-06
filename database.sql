-- Supply Exchange - database schema (PostgreSQL / Supabase).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- The server (Node.js) is the ONLY client of this table. The browser never talks to it.

create table if not exists public.products (
  id          bigint generated always as identity primary key,
  name        text          not null check (char_length(name) between 1 and 100),
  description text          not null default '' check (char_length(description) <= 500),
  price       numeric(10,2) not null check (price >= 0),
  currency    char(3)       not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  stock       integer       not null default 0 check (stock >= 0),
  category    text          not null default 'General' check (char_length(category) between 1 and 50),
  updated_at  timestamptz   not null default now()
);

create index if not exists products_category_idx on public.products (lower(category));

-- Row Level Security: on, with explicit policies for the key the server uses.
alter table public.products enable row level security;

drop policy if exists "server can read products"   on public.products;
drop policy if exists "server can create products" on public.products;
drop policy if exists "server can update products" on public.products;
drop policy if exists "server can delete products" on public.products;

create policy "server can read products"   on public.products for select to anon using (true);
create policy "server can create products" on public.products for insert to anon with check (true);
create policy "server can update products" on public.products for update to anon using (true) with check (true);
create policy "server can delete products" on public.products for delete to anon using (true);

grant select, insert, update, delete on public.products to anon;

-- Sample data (only when the table is empty).
insert into public.products (name, description, price, currency, stock, category)
select * from (values
  ('Orbit Mechanical Keyboard', 'Hot-swappable 75% keyboard with aluminium case.', 129.00, 'EUR', 24, 'Peripherals'),
  ('Nebula 27" Monitor',        '4K IPS display, 144 Hz, USB-C power delivery.',   449.90, 'EUR',  9, 'Displays'),
  ('Comet Wireless Mouse',      'Ergonomic mouse, 70-day battery.',                 59.50, 'EUR', 41, 'Peripherals'),
  ('Pulsar USB-C Hub',          '8-in-1 hub: HDMI, SD, Ethernet, 100 W pass-through.', 74.00, 'EUR', 0, 'Accessories')
) as v(name, description, price, currency, stock, category)
where not exists (select 1 from public.products);
