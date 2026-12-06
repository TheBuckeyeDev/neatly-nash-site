create table settings (
  owner text primary key,
  business_name text not null,
  day_rate_cents integer not null,
  half_day_minimum boolean not null,
  round_to_cents integer not null,
  bin_markup_bps integer not null,
  travel_fee_cents integer not null,
  service_towns text not null,
  comeback_included boolean not null,
  donations_same_day boolean not null,
  updated_at timestamptz not null default now()
);

create table jobs (
  id text primary key,
  owner text not null,
  client_name text not null,
  phone text not null default '',
  email text not null default '',
  town text not null default '',
  service text not null,
  status text not null,
  labor_cents integer not null,
  bins_cents integer not null,
  travel_cents integer not null,
  quote_json text not null,
  scheduled_on text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index jobs_owner_updated on jobs (owner, updated_at desc);
