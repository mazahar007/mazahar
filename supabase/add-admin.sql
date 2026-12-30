-- Run this once, after you have made your own user in Supabase > Authentication > Users.
-- Put your email between the quotes. It should answer with one row.
insert into private.admins (user_id)
select id from auth.users where lower(email) = lower('YOUR-EMAIL-HERE')
on conflict do nothing
returning 'admin added' as result;
