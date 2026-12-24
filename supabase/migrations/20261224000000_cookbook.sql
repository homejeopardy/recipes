-- Everyone can read recipes. Only invited members can change them or see notes and history.
create schema if not exists private;

create table public.members (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null default 'editor' check (role in ('owner','editor')),
  created_at timestamptz not null default now()
);
create table public.invites (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  role text not null default 'editor' check (role in ('owner','editor')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references auth.users on delete set null,
  used_at timestamptz
);
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  tags text[] not null default '{}',
  servings numeric check (servings > 0),
  minutes integer check (minutes > 0),
  image_url text not null default '' check (image_url = '' or image_url ~* '^https?://'),
  source_url text not null default '' check (source_url = '' or source_url ~* '^https?://'),
  ingredients text[] not null default '{}',
  steps text[] not null default '{}',
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  cooked_on date,
  rating smallint check (rating between 1 and 5),
  note text not null default '' check (char_length(note) <= 4000),
  next_time boolean not null default false,
  created_at timestamptz not null default now(),
  check (cooked_on is not null or note <> '')
);
create index entries_recipe on public.entries (recipe_id);
create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  recipe_id uuid not null references public.recipes on delete cascade,
  primary key (user_id, recipe_id)
);

create function private.is_member() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where user_id = (select auth.uid())) $$;
create function private.is_owner() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'owner') $$;
revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

create function private.touch() returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); new.created_by := old.created_by; new.created_at := old.created_at; return new; end $$;
create trigger touch before update on public.recipes for each row execute function private.touch();

-- An invite works once. The row lock stops two people using the same link at the same moment.
create function public.redeem_invite(invite text, display_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.invites; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  if exists (select 1 from public.members where user_id = uid) then return 'already'; end if;
  select * into i from public.invites where token = invite for update;
  if not found or i.used_at is not null or i.expires_at < now() then
    raise exception 'This invite has expired or was already used';
  end if;
  insert into public.members (user_id, name, role) values (uid, left(coalesce(nullif(trim(display_name), ''), 'Cook'), 60), i.role);
  update public.invites set used_by = uid, used_at = now() where token = invite;
  return i.role;
end $$;
revoke all on function public.redeem_invite(text, text) from public, anon;
grant execute on function public.redeem_invite(text, text) to authenticated;

alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.recipes enable row level security;
alter table public.entries enable row level security;
alter table public.favorites enable row level security;

revoke all on public.members, public.invites, public.recipes, public.entries, public.favorites from anon, authenticated;
grant select on public.recipes to anon, authenticated;
grant insert, update, delete on public.recipes to authenticated;
grant select, delete on public.members to authenticated;
grant select, delete on public.invites to authenticated;
grant insert (role) on public.invites to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
grant select, insert, delete on public.favorites to authenticated;

create policy "anyone reads recipes" on public.recipes for select to anon, authenticated using (true);
create policy "members add recipes" on public.recipes for insert to authenticated with check ((select private.is_member()) and created_by = (select auth.uid()));
create policy "members edit recipes" on public.recipes for update to authenticated using ((select private.is_member())) with check ((select private.is_member()));
create policy "adder or owner deletes" on public.recipes for delete to authenticated using ((select private.is_owner()) or ((select private.is_member()) and created_by = (select auth.uid())));

create policy "members see members" on public.members for select to authenticated using ((select private.is_member()));
create policy "owner removes others" on public.members for delete to authenticated using ((select private.is_owner()) and user_id <> (select auth.uid()));
create policy "owner sees invites" on public.invites for select to authenticated using ((select private.is_owner()));
create policy "owner invites editors" on public.invites for insert to authenticated with check ((select private.is_owner()) and role = 'editor');
create policy "owner cancels invites" on public.invites for delete to authenticated using ((select private.is_owner()));

create policy "members read entries" on public.entries for select to authenticated using ((select private.is_member()));
create policy "members write own entries" on public.entries for insert to authenticated with check ((select private.is_member()) and author = (select auth.uid()));
create policy "members edit own entries" on public.entries for update to authenticated using ((select private.is_member()) and author = (select auth.uid())) with check ((select private.is_member()) and author = (select auth.uid()));
create policy "members delete own entries" on public.entries for delete to authenticated using ((select private.is_member()) and author = (select auth.uid()));
create policy "own favorites" on public.favorites for all to authenticated using ((select private.is_member()) and user_id = (select auth.uid())) with check ((select private.is_member()) and user_id = (select auth.uid()));

-- Photos: public to view, members upload into their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg','image/webp','image/png']) on conflict (id) do nothing;
create policy "members upload photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select private.is_member()) and (storage.foldername(name))[1] = (select auth.uid())::text);

-- The first person in becomes the owner, using this one-time invite.
insert into public.invites (role) values ('owner');
