-- ============================================================
-- Compteur d'heures nounou — schéma Supabase
-- À exécuter dans Supabase : SQL Editor → New query → Run
-- ============================================================

-- ---------- 1. Qui a quel rôle ----------
-- Cette table associe un email à un rôle AVANT la création du compte.
-- ⚠️ Remplacez les emails d'exemple par les vrais, puis ré-exécutez si besoin.

create table if not exists public.role_assignments (
  email text primary key,
  role text not null check (role in ('parent', 'nounou')),
  display_name text not null
);

insert into public.role_assignments (email, role, display_name) values
  ('didier.riche3@gmail.com', 'parent', 'Didier'),
  ('mandana.riche@gmail.com', 'parent', 'Mandana'),
  ('zohra@nounou.famille', 'nounou', 'Zohra')
on conflict (email) do update
  set role = excluded.role, display_name = excluded.display_name;

-- ---------- 2. Tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null check (role in ('parent', 'nounou'))
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  label_type1 text not null default 'Garde',
  label_type2 text not null default 'Ménage',
  rate_type1 numeric not null default 12,
  rate_type2 numeric not null default 12,
  default_virement numeric not null default 500
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  work_date date not null,
  hour_type text not null check (hour_type in ('type1', 'type2')),
  start_time time not null,
  end_time time not null,
  hours numeric not null check (hours > 0),
  entered_by uuid not null references public.profiles (id),
  entered_role text not null check (entered_role in ('parent', 'nounou')),
  status text not null default 'pending' check (status in ('pending', 'validated')),
  validated_by uuid references public.profiles (id),
  validated_at timestamptz,
  month_closed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.closed_months (
  id uuid primary key default gen_random_uuid(),
  month text not null unique, -- 'YYYY-MM'
  hours_type1 numeric not null,
  hours_type2 numeric not null,
  rate_type1 numeric not null,
  rate_type2 numeric not null,
  total_amount numeric not null,
  virement numeric not null,
  cash numeric not null,
  closed_by uuid references public.profiles (id),
  closed_at timestamptz not null default now()
);

-- ---------- 3. Fonctions ----------

-- rôle de l'utilisateur connecté
create or replace function public.my_role()
returns text
language sql stable security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- création automatique du profil à la création d'un compte,
-- d'après la table role_assignments
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  ra record;
begin
  select * into ra from public.role_assignments where lower(email) = lower(new.email);
  if found then
    insert into public.profiles (id, display_name, role)
    values (new.id, ra.display_name, ra.role)
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- rattrapage : profils pour les comptes déjà créés
insert into public.profiles (id, display_name, role)
select u.id, ra.display_name, ra.role
from auth.users u
join public.role_assignments ra on lower(ra.email) = lower(u.email)
on conflict (id) do update
  set display_name = excluded.display_name, role = excluded.role;

-- clôture d'un mois (atomique, réservée aux parents)
create or replace function public.close_month(p_month text, p_virement numeric)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_h1 numeric;
  v_h2 numeric;
  v_r1 numeric;
  v_r2 numeric;
  v_total numeric;
  v_vir numeric;
begin
  if public.my_role() is distinct from 'parent' then
    raise exception 'forbidden: parents only';
  end if;
  if exists (select 1 from public.closed_months where month = p_month) then
    raise exception 'month already closed';
  end if;
  if exists (
    select 1 from public.time_entries
    where to_char(work_date, 'YYYY-MM') = p_month and status = 'pending'
  ) then
    raise exception 'pending entries remain';
  end if;

  select rate_type1, rate_type2 into v_r1, v_r2 from public.settings where id = 1;

  select
    coalesce(sum(hours) filter (where hour_type = 'type1'), 0),
    coalesce(sum(hours) filter (where hour_type = 'type2'), 0)
  into v_h1, v_h2
  from public.time_entries
  where to_char(work_date, 'YYYY-MM') = p_month and status = 'validated';

  v_total := v_h1 * v_r1 + v_h2 * v_r2;
  if v_total <= 0 then
    raise exception 'no validated entries for this month';
  end if;

  v_vir := least(greatest(coalesce(p_virement, 0), 0), v_total);

  insert into public.closed_months
    (month, hours_type1, hours_type2, rate_type1, rate_type2,
     total_amount, virement, cash, closed_by)
  values
    (p_month, v_h1, v_h2, v_r1, v_r2,
     v_total, v_vir, v_total - v_vir, auth.uid());

  update public.time_entries
  set month_closed = true
  where to_char(work_date, 'YYYY-MM') = p_month;
end;
$$;

revoke all on function public.close_month(text, numeric) from public, anon;
grant execute on function public.close_month(text, numeric) to authenticated;

-- un mois clôturé ne peut plus recevoir de saisies
create or replace function public.is_month_open(d date)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.closed_months where month = to_char(d, 'YYYY-MM')
  )
$$;

-- ---------- 4. Sécurité (RLS) ----------

alter table public.role_assignments enable row level security;
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.time_entries enable row level security;
alter table public.closed_months enable row level security;

-- role_assignments : aucun accès client (gérée uniquement ici, dans le SQL Editor)

-- profiles : lecture par tout utilisateur connecté ayant un profil
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

-- settings : lecture pour tous les connectés, modification parents seulement
drop policy if exists "settings_select" on public.settings;
create policy "settings_select" on public.settings
  for select to authenticated using (true);

drop policy if exists "settings_update" on public.settings;
create policy "settings_update" on public.settings
  for update to authenticated
  using (public.my_role() = 'parent')
  with check (public.my_role() = 'parent');

-- time_entries : lecture pour tous les connectés
drop policy if exists "entries_select" on public.time_entries;
create policy "entries_select" on public.time_entries
  for select to authenticated using (true);

-- insertion : pour soi-même, avec son vrai rôle, dans un mois non clôturé
drop policy if exists "entries_insert" on public.time_entries;
create policy "entries_insert" on public.time_entries
  for insert to authenticated
  with check (
    entered_by = auth.uid()
    and entered_role = public.my_role()
    and status = 'pending'
    and month_closed = false
    and public.is_month_open(work_date)
  );

-- validation : uniquement par l'autre rôle, mois non clôturé
drop policy if exists "entries_validate" on public.time_entries;
create policy "entries_validate" on public.time_entries
  for update to authenticated
  using (
    month_closed = false
    and status = 'pending'
    and entered_role is distinct from public.my_role()
  )
  with check (
    status = 'validated'
    and validated_by = auth.uid()
  );

-- modification : chacun peut modifier sa propre saisie tant qu'elle est en attente
drop policy if exists "entries_edit_own" on public.time_entries;
create policy "entries_edit_own" on public.time_entries
  for update to authenticated
  using (month_closed = false and status = 'pending' and entered_by = auth.uid())
  with check (status = 'pending' and entered_by = auth.uid());

-- admin : les parents peuvent modifier toute saisie d'un mois non clôturé
drop policy if exists "entries_edit_parent" on public.time_entries;
create policy "entries_edit_parent" on public.time_entries
  for update to authenticated
  using (month_closed = false and public.my_role() = 'parent')
  with check (month_closed = false and public.my_role() = 'parent');

-- suppression : sa propre saisie en attente ; les parents (admin) : toute
-- saisie d'un mois non clôturé, même validée
drop policy if exists "entries_delete" on public.time_entries;
create policy "entries_delete" on public.time_entries
  for delete to authenticated
  using (
    month_closed = false
    and (public.my_role() = 'parent'
         or (entered_by = auth.uid() and status = 'pending'))
  );

-- closed_months : lecture pour tous les connectés,
-- écriture uniquement via la fonction close_month()
drop policy if exists "closed_select" on public.closed_months;
create policy "closed_select" on public.closed_months
  for select to authenticated using (true);
