---
name: offline-pwa
description: Offline-first rules for this app. Use for database, sync, service worker or install work.
---

- Write to Dexie first, in one transaction with an outbox record.
- Sync small changed records in batches; UUIDv7 IDs make retries safe.
- Never silently overwrite; show Saved on phone, Syncing, Synced, Needs attention.
- vite-plugin-pwa; fonts and icons local; "Update available" prompt; never reload during a form.
- Request persistent storage. Test by going offline, saving, reopening and syncing.
