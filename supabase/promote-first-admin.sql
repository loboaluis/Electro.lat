-- Sustituye el correo por el que registraste en el portal y ejecútalo como owner
-- desde SQL Editor de Supabase. Las nuevas cuentas siguen siendo clientes.
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'TU_CORREO@EJEMPLO.COM');
