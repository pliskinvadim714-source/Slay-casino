-- SLAY CASINO DEMO: Supabase schema
-- Run in Supabase SQL Editor. This uses free virtual tokens only.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'user' check (role in ('user','owner')),
  demo_tokens integer not null default 10000 check (demo_tokens >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users can read only their own profile. No client-side role/token updates.
create policy "Users read own profile"
on public.profiles for select
to authenticated
using (auth.uid() = id);

-- Automatically create a normal user profile after signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, role, demo_tokens)
  values (new.id, new.email, 'user', 10000);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- IMPORTANT: after registering your own account in Supabase Auth,
-- copy its UUID from Authentication > Users and run:
-- update public.profiles set role = 'owner' where id = 'YOUR-USER-UUID';
-- Do not expose the Supabase service_role key in frontend code.
