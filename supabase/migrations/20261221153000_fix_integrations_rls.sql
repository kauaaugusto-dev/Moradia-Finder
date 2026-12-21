alter table if exists public.integrations enable row level security;

revoke all on table public.integrations from anon;
revoke all on table public.integrations from authenticated;

grant select on table public.integrations to service_role;
grant insert, update, delete on table public.integrations to service_role;

drop policy if exists "Users manage integrations" on public.integrations;
drop policy if exists "Public read integrations" on public.integrations;
drop policy if exists "Public integrations access" on public.integrations;

