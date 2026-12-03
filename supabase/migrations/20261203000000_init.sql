-- Clear Now Now portal: initial schema
-- Server code uses the service-role key and checks access itself.
-- Row level security below lets the browser (anon key + user session) read only
-- the signed-in client's own rows, which is what Supabase Realtime uses.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

-- Create a profile for every new sign-up
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.raw_user_meta_data->>'phone',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.quotes (
  id uuid primary key,
  ref text not null unique,
  user_id uuid references public.profiles(id),
  input jsonb not null,
  lines jsonb not null,
  total_ngn numeric not null,
  low_ngn numeric not null,
  high_ngn numeric not null,
  fx_rate numeric not null,
  us_port text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table public.shipments (
  id uuid primary key,
  ref text not null unique,
  user_id uuid not null references public.profiles(id),
  quote_id uuid not null references public.quotes(id),
  service text not null check (service in ('full','ship_only','ship_support')),
  method text not null check (method in ('roro','container')),
  vehicle jsonb not null,
  consignee_name text not null,
  phone text not null default '',
  pickup_zip text not null,
  delivery_address text not null,
  current_stage int not null default 1,
  status text not null default 'active' check (status in ('active','issue','completed','cancelled')),
  terminal text,
  vessel text,
  eta timestamptz,
  arrived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.shipments (user_id);

create table public.stage_events (
  id uuid primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  stage int not null,
  kind text not null check (kind in ('completed','update','issue')),
  note text not null default '',
  proof_path text,
  proof_name text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.stage_events (shipment_id);

create table public.messages (
  id uuid primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  stage int,
  author_id uuid references public.profiles(id),
  author_role text not null,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index on public.messages (shipment_id);

create table public.payments (
  id uuid primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  pay_stage int not null check (pay_stage between 1 and 4),
  label text not null,
  amount_ngn numeric not null,
  status text not null default 'due' check (status in ('due','paid')),
  reference text not null default '',
  due_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.payments (shipment_id);
create index on public.payments (reference);

create table public.cost_actuals (
  id uuid primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  line_key text not null,
  amount_ngn numeric not null,
  receipt_path text,
  updated_at timestamptz not null default now(),
  unique (shipment_id, line_key)
);

create table public.documents (
  id uuid primary key,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  kind text not null,
  name text not null,
  path text not null,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  channel text not null,
  "to" text not null,
  body text not null,
  status text not null,
  created_at timestamptz not null default now()
);

-- Rate tables for the instant quote (edited from /admin/rates)
create table public.rate_settings (
  key text primary key,
  label text not null,
  value numeric not null,
  unit text not null default '',
  verify boolean not null default false,
  sort int not null default 0
);
create table public.freight_lanes (
  id text primary key,
  us_port text not null,
  method text not null check (method in ('roro','container')),
  size_class text not null check (size_class in ('sedan','suv','pickup')),
  usd numeric not null,
  valid_until date
);
create table public.towing_zones (
  id text primary key,
  label text not null,
  zip_from int not null,
  zip_to int not null,
  us_port text not null,
  usd numeric not null
);
create table public.delivery_zones (
  id text primary key,
  name text not null,
  ngn numeric not null,
  sort int not null default 0
);
create table public.reference_values (
  id text primary key,
  make text not null,
  model text not null,
  year_from int not null,
  year_to int not null,
  usd numeric not null
);

-- Row level security
alter table public.profiles enable row level security;
alter table public.quotes enable row level security;
alter table public.shipments enable row level security;
alter table public.stage_events enable row level security;
alter table public.messages enable row level security;
alter table public.payments enable row level security;
alter table public.cost_actuals enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.rate_settings enable row level security;
alter table public.freight_lanes enable row level security;
alter table public.towing_zones enable row level security;
alter table public.delivery_zones enable row level security;
alter table public.reference_values enable row level security;

create policy "own profile" on public.profiles for select using (id = auth.uid());
create policy "own quotes" on public.quotes for select using (user_id = auth.uid());
create policy "own shipments" on public.shipments for select using (user_id = auth.uid());
create policy "own events" on public.stage_events for select using (exists (select 1 from public.shipments s where s.id = shipment_id and s.user_id = auth.uid()));
create policy "own messages" on public.messages for select using (exists (select 1 from public.shipments s where s.id = shipment_id and s.user_id = auth.uid()));
create policy "own payments" on public.payments for select using (exists (select 1 from public.shipments s where s.id = shipment_id and s.user_id = auth.uid()));
create policy "own actuals" on public.cost_actuals for select using (exists (select 1 from public.shipments s where s.id = shipment_id and s.user_id = auth.uid()));
create policy "own documents" on public.documents for select using (exists (select 1 from public.shipments s where s.id = shipment_id and s.user_id = auth.uid()));
create policy "read rates" on public.rate_settings for select using (true);
create policy "read freight" on public.freight_lanes for select using (true);
create policy "read towing" on public.towing_zones for select using (true);
create policy "read delivery" on public.delivery_zones for select using (true);
create policy "read refs" on public.reference_values for select using (true);

-- Live tracking
alter publication supabase_realtime add table public.shipments, public.stage_events, public.messages, public.payments;

-- Private bucket for proof, receipts and client documents
insert into storage.buckets (id, name, public) values ('files', 'files', false) on conflict do nothing;
