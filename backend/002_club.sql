-- Dedicated to explicitly published catch posts. No access from browser roles.
create table public.lure_club_entries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  parent_id uuid references public.lure_club_entries(id) on delete cascade,
  author_hash text not null check (author_hash ~ '^[0-9a-f]{64}$'),
  client_hash text not null check (client_hash ~ '^[0-9a-f]{64}$'),
  nickname text not null check (length(trim(nickname)) between 1 and 16),
  body text not null check (length(trim(body)) between 1 and 500),
  photo text check (photo is null or (parent_id is null and length(photo) between 120 and 310000 and photo like 'data:image/jpeg;base64,/9j/%')),
  visible boolean not null default true
);
alter table public.lure_club_entries enable row level security;
revoke all on public.lure_club_entries from public,anon,authenticated;
grant select, insert, delete on public.lure_club_entries to service_role;
create index lure_club_thread_time on public.lure_club_entries(parent_id,created_at desc);
create index lure_club_recent on public.lure_club_entries(created_at desc);
create index lure_club_writer on public.lure_club_entries(author_hash,created_at desc);
create index lure_club_traffic on public.lure_club_entries(client_hash,created_at desc);
comment on table public.lure_club_entries is 'User-publications only. The club edge function returns no hashes. Hide a post by setting visible=false.';
