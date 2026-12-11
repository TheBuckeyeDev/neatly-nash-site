create table if not exists job_deposit_paid (
  owner text not null,
  job_id text not null,
  paid_at timestamptz not null default now(),
  primary key (owner, job_id)
);