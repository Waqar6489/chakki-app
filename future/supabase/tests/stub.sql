-- Stand-in for Supabase sign-in, for local testing only. Never run this on Supabase.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
grant usage on schema auth, public to authenticated; grant execute on function auth.uid() to authenticated;
