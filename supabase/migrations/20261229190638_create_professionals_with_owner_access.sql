create table public.professionals (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name_key text not null check (char_length(name_key) between 2 and 160),
 payload jsonb not null check (jsonb_typeof(payload)='object' and jsonb_typeof(payload->'name')='string'),
 revision integer not null default 1 check (revision > 0),
 updated_at timestamptz not null default now(),
 unique(owner,name_key)
);
alter table public.professionals enable row level security;
revoke all on table public.professionals from anon, public;
grant select, insert, update, delete on table public.professionals to authenticated;
create policy "Owner can read" on public.professionals for select to authenticated using ((select auth.uid())=owner);
create policy "Owner can create" on public.professionals for insert to authenticated with check ((select auth.uid())=owner);
create policy "Owner can update" on public.professionals for update to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create policy "Owner can delete" on public.professionals for delete to authenticated using ((select auth.uid())=owner);
