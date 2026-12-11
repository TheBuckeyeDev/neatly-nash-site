create table if not exists share_attempts (
  bucket text not null,
  at timestamptz not null default now()
);

create index if not exists share_attempts_bucket_at on share_attempts (bucket, at);