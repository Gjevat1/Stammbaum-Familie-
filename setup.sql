-- Einmal im Supabase SQL Editor ausführen.
create table public.members (
  user_id uuid primary key references auth.users on delete cascade,
  email text, name text,
  role text not null default 'member',
  approved boolean not null default false
);
create table public.persons (
  id text primary key,
  data jsonb not null,
  status text not null default 'pending' check (status in ('pending','approved')),
  created_by uuid references auth.users on delete set null
);
create function public.is_member() returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from members where user_id = auth.uid() and approved) $$;
create function public.is_admin() returns boolean language sql security definer set search_path = public as
$$ select exists(select 1 from members where user_id = auth.uid() and approved and role = 'admin') $$;
create function public.new_member() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  insert into members(user_id, email, name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', new.email));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_member();

alter table public.members enable row level security;
alter table public.persons enable row level security;
grant select, update on public.members to authenticated;
grant select, insert, update, delete on public.persons to authenticated;

create policy m_read on public.members for select to authenticated using (user_id = auth.uid() or is_admin());
create policy m_update on public.members for update to authenticated using (is_admin()) with check (is_admin());
create policy p_read on public.persons for select to authenticated
  using (is_admin() or (is_member() and (status = 'approved' or created_by = auth.uid())));
create policy p_insert on public.persons for insert to authenticated
  with check (is_admin() or (is_member() and status = 'pending' and created_by = auth.uid()));
create policy p_update on public.persons for update to authenticated using (is_admin()) with check (is_admin());
create policy p_delete on public.persons for delete to authenticated using (is_admin());

-- NACH deiner eigenen Registrierung in der App (E-Mail anpassen, einzeln ausführen):
-- update public.members set role = 'admin', approved = true where email = 'DEINE@EMAIL.AT';

-- Ab v010: Mitglieder korrigieren eigene Einträge (danach neue Freigabe)
drop policy if exists p_update_own on public.persons;
create policy p_update_own on public.persons for update to authenticated
  using (is_member() and created_by = auth.uid())
  with check (is_member() and created_by = auth.uid() and status = 'pending');

-- Ab v011
alter table public.members add column if not exists country text, add column if not exists city text,
  add column if not exists village text, add column if not exists lang text;
create or replace function public.new_member() returns trigger language plpgsql security definer set search_path = public as
$$ begin
  insert into members(user_id, email, name, country, city, village, lang)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', new.email),
    new.raw_user_meta_data->>'country', new.raw_user_meta_data->>'city',
    new.raw_user_meta_data->>'village', new.raw_user_meta_data->>'lang')
  on conflict (user_id) do nothing;
  return new;
end $$;

-- Ab v019: "Das bin ich"
alter table public.members add column if not exists person_id text, add column if not exists claim_id text;
create or replace function public.claim_person(pid text) returns void language sql security definer set search_path = public as
$$ update members set claim_id = pid where user_id = auth.uid() and approved $$;
create or replace function public.my_person() returns text language sql security definer set search_path = public as
$$ select person_id from members where user_id = auth.uid() and approved $$;
drop policy if exists p_update_self on public.persons;
create policy p_update_self on public.persons for update to authenticated
  using (id = my_person()) with check (id = my_person() and status = 'approved');

-- Ab v020: Kommentare
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  person_id text not null references public.persons on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author text,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create or replace function public.set_author() returns trigger language plpgsql security definer set search_path = public as
$$ begin new.author := (select name from members where user_id = auth.uid()); new.created_at := now(); return new; end $$;
drop trigger if exists comment_author on public.comments;
create trigger comment_author before insert on public.comments for each row execute function public.set_author();
alter table public.comments enable row level security;
grant select, insert, delete on public.comments to authenticated;
drop policy if exists c_read on public.comments;
drop policy if exists c_insert on public.comments;
drop policy if exists c_delete on public.comments;
create policy c_read on public.comments for select to authenticated using (is_member());
create policy c_insert on public.comments for insert to authenticated with check (is_member() and user_id = auth.uid());
create policy c_delete on public.comments for delete to authenticated using (is_admin() or (is_member() and user_id = auth.uid()));
