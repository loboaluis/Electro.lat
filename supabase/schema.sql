-- Electrotech: perfiles y solicitudes iniciales.
-- Ejecutar una sola vez desde Supabase > SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  company_name text not null default '',
  email text not null unique,
  phone text not null default '',
  address text not null default '',
  role text not null default 'client' check (role in ('admin', 'client')),
  currency text not null default 'EUR' check (currency in ('COP', 'EUR', 'USD')),
  created_at timestamptz not null default now(),
  constraint profiles_name_or_company_required check (nullif(trim(full_name), '') is not null or nullif(trim(company_name), '') is not null)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if nullif(trim(new.raw_user_meta_data ->> 'full_name'), '') is null
     and nullif(trim(new.raw_user_meta_data ->> 'company_name'), '') is null then
    raise exception 'Se requiere el nombre de la persona o el de la empresa.';
  end if;
  if nullif(trim(new.raw_user_meta_data ->> 'phone'), '') is null then
    raise exception 'Se requiere un teléfono de contacto.';
  end if;
  insert into public.profiles (id, full_name, company_name, email, phone, address, currency)
  values (
    new.id,
    coalesce(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    coalesce(trim(new.raw_user_meta_data ->> 'company_name'), ''),
    new.email,
    coalesce(trim(new.raw_user_meta_data ->> 'phone'), ''),
    coalesce(trim(new.raw_user_meta_data ->> 'address'), ''),
    case when new.raw_user_meta_data ->> 'currency' in ('COP', 'EUR', 'USD')
      then new.raw_user_meta_data ->> 'currency' else 'EUR' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
drop policy if exists "Users read own or admin reads all profiles" on public.profiles;
create policy "Users read own or admin reads all profiles"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Users update own profile fields" on public.profiles;
create policy "Users update own profile fields"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
grant select on public.profiles to authenticated;
grant update (full_name, company_name, phone, address, currency) on public.profiles to authenticated;

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique default ('ET-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  client_id uuid references public.profiles(id) on delete set null,
  client_name text not null,
  client_email text,
  service_type text not null,
  device text not null default 'Equipo por identificar',
  urgency text not null default 'Normal' check (urgency in ('Normal', 'Urgente', 'Programable')),
  description text not null default '',
  status text not null default 'Pendiente' check (status in ('Pendiente', 'Esperando aprobación', 'En reparación', 'Completado', 'Rechazado')),
  currency text not null default 'EUR' check (currency in ('COP', 'EUR', 'USD')),
  labor numeric(12,2) not null default 0 check (labor >= 0),
  materials numeric(12,2) not null default 0 check (materials >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_requests_client_created_idx
  on public.service_requests (client_id, created_at desc);
alter table public.service_requests enable row level security;
drop policy if exists "Clients read own requests; admin reads all" on public.service_requests;
create policy "Clients read own requests; admin reads all"
  on public.service_requests for select to authenticated
  using (client_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Clients create own requests; admin can create" on public.service_requests;
create policy "Clients create own requests; admin can create"
  on public.service_requests for insert to authenticated
  with check (
    (client_id = (select auth.uid())
      and client_email = (select p.email from public.profiles p where p.id = (select auth.uid()))
      and status = 'Pendiente' and labor = 0 and materials = 0)
    or (select public.is_admin())
  );
drop policy if exists "Only admin updates requests" on public.service_requests;
create policy "Only admin updates requests"
  on public.service_requests for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
grant select, insert, update on public.service_requests to authenticated;

-- Tras registrarte con tu correo, ejecuta promote-first-admin.sql una vez.
