create table public.fitness_records (
 owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text) <= 4000000)
);
alter table public.fitness_records enable row level security;
revoke all on public.fitness_records from anon, authenticated;
grant select,insert,update on public.fitness_records to authenticated;
create policy personal_records on public.fitness_records for all to authenticated
using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create table public.signup_limits (
 fingerprint text primary key, attempts int not null, window_start timestamptz not null
);
alter table public.signup_limits enable row level security;
revoke all on public.signup_limits from anon, authenticated;
grant all on public.signup_limits to service_role;
create function public.allow_signup(fingerprint_key text) returns boolean language plpgsql security invoker set search_path='' as $$
declare counter int;
begin
 delete from public.signup_limits where window_start < now()-interval '1 hour';
 insert into public.signup_limits as l values(fingerprint_key,1,now())
 on conflict(fingerprint) do update set attempts=l.attempts+1 returning attempts into counter;
 return counter<=8;
end;
$$;
revoke execute on function public.allow_signup(text) from public,anon,authenticated;
grant execute on function public.allow_signup(text) to service_role;
