# Online database setup

1. In your Supabase project, open the SQL editor, paste all of `migrations/001_init.sql` and run it once.
2. Under Authentication, add a user (the mill owner's email and a temporary password).
3. In the SQL editor, run this with your mill's name and that email:

```sql
with b as (insert into businesses (name) values ('My first mill') returning id)
insert into memberships (business_id, user_id, role)
select b.id, u.id, 'owner' from b, auth.users u where u.email = 'owner@example.com';
```

4. Turn off public sign-ups in the Authentication settings.

Never run `tests/stub.sql` on Supabase. Never put the secret (service_role) key in the app.

## Staff accounts

First run `migrations/002_staff_function_access.sql` once in the SQL editor.

Run these in the project folder (the project ref is the first part of your project URL):

```
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy staff
```

Then in the app sign in as the owner, tap Sync now, and open More > Staff.
