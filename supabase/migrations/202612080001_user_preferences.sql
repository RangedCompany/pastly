begin;

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system'
    constraint user_preferences_theme check (theme in ('system', 'light', 'dark'))
);

alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from public, anon, authenticated;
grant select, insert, update on public.user_preferences to authenticated;

create policy pastly_user_preferences_read on public.user_preferences for select to authenticated
using ((select auth.uid()) = user_id);
create policy pastly_user_preferences_insert on public.user_preferences for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy pastly_user_preferences_update on public.user_preferences for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

commit;
