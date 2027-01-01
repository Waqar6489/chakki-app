---
name: supabase-security
description: Database and security rules. Use for tables, migrations, sign-in, roles or backup.
---

- Row-level security on every table, filtered by business membership; test that mill A cannot read mill B.
- Server checks role permissions. Service key only in Edge Functions, never in app or repository.
- Money and flour tables: insert only, no update or delete.
- Versioned migrations. Daily encrypted export; test restore.
