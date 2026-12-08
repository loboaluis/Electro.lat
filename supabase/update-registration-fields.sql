-- Actualiza el esquema ya instalado para los datos ampliados del registro.
-- Ejecutar una sola vez desde Supabase > SQL Editor.

alter table public.profiles
  add column if not exists company_name text not null default '',
  add column if not exists email text,
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '';

update public.profiles p
set email = u.email,
    full_name = coalesce(nullif(trim(p.full_name), ''), split_part(u.email, '@', 1))
from auth.users u
where p.id = u.id;

alter table public.profiles alter column email set not null;
create unique index if not exists profiles_email_unique_idx on public.profiles (email);
alter table public.profiles drop constraint if exists profiles_name_or_company_required;
alter table public.profiles add constraint profiles_name_or_company_required
  check (nullif(trim(full_name), '') is not null or nullif(trim(company_name), '') is not null);

grant update (full_name, company_name, phone, address, currency) on public.profiles to authenticated;

alter table public.service_requests add column if not exists client_email text;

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

drop policy if exists "Clients create own requests; admin can create" on public.service_requests;
create policy "Clients create own requests; admin can create"
  on public.service_requests for insert to authenticated
  with check (
    (client_id = (select auth.uid())
      and client_email = (select p.email from public.profiles p where p.id = (select auth.uid()))
      and status = 'Pendiente' and labor = 0 and materials = 0)
    or (select public.is_admin())
  );
