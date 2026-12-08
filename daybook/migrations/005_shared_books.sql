create table if not exists shared_books (
  code text primary key,
  shelf text not null,
  updated_at timestamptz not null default now()
);
