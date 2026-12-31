-- Additive migration; existing professional data and policies are untouched.
create table public.event_scales (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_date date not null,
  payload jsonb not null,
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint event_scales_payload check (
    jsonb_typeof(payload) = 'object'
    and jsonb_typeof(payload->'client') = 'string'
    and char_length(payload->>'client') between 1 and 200
    and jsonb_typeof(payload->'slots') = 'array'
    and jsonb_array_length(payload->'slots') <= 500
  )
);
create index event_scales_owner_date on public.event_scales(owner,event_date);
alter table public.event_scales enable row level security;
revoke all on public.event_scales from public, anon, authenticated;
grant select, insert, update, delete on public.event_scales to authenticated;
create policy event_scales_select on public.event_scales for select to authenticated using ((select auth.uid()) = owner);
create policy event_scales_insert on public.event_scales for insert to authenticated with check ((select auth.uid()) = owner);
create policy event_scales_update on public.event_scales for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy event_scales_delete on public.event_scales for delete to authenticated using ((select auth.uid()) = owner);
