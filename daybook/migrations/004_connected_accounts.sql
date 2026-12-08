create table connected_accounts (
  owner text not null,
  provider text not null,
  state text not null,
  account_label text not null default '',
  external_account_id text not null default '',
  settings text not null default '{}',
  token_cipher text not null default '',
  token_expires_at timestamptz,
  status_detail text not null default '',
  connected_at timestamptz,
  last_sync_at timestamptz,
  primary key (owner, provider)
);

create table pay_links (
  owner text not null,
  provider text not null,
  ref text not null,
  cents integer not null,
  url text not null,
  external_id text not null default '',
  created_at timestamptz not null default now(),
  primary key (owner, provider, ref, cents)
);
