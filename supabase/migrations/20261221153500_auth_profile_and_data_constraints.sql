create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (id) do update
  set full_name = excluded.full_name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.property_prices
  add constraint property_prices_nonnegative
  check (
    (rent is null or rent >= 0)
    and (iptu is null or iptu >= 0)
    and (condo is null or condo >= 0)
    and (fire_insurance is null or fire_insurance >= 0)
    and (deposit is null or deposit >= 0)
    and (first_rent is null or first_rent >= 0)
    and (other_recurring is null or other_recurring >= 0)
  );

alter table public.properties
  add constraint properties_valid_coordinates
  check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  );
