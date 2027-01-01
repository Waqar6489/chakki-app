# Progress
Done: 4 project skills; fee, flour balance, payment and token rules with tests (part of phase 2).
To add by hand: docs/SRS.md, docs/UI-BRIEF.md, design/ (Stitch screens).
Run: npm install, then npm test and npm run check.
Phase 1 (part): app shell, navigation, 3 languages, greeting, Home, offline open. Checked at 390, 834, 1280.
Phase 1 code complete: search, banner, confirm dialog, opening, update prompt, bundled fonts. Banner and dialog are not used on a page yet; update prompt and real-phone install untested.
Run: npm run dev (try it), npm run build, npm run preview (offline test).
Phase 2 done: weights, cleaning, saved rates, power change, settlement, money status, cancel, overdue, closing, stock (14 tests). Not connected to screens yet.
Extra payment is kept as credit after a yes. Phase 3 (part): local database for customers, orders, payments, outbox; 16 tests. Search reads it.
Screens built: Add Customer, customer list and search, New Wheat (sample rates). Tested offline in a browser.
Done: header notification bell, rates and mill name (More page), motion and spacing tokens. 17 tests.
Done: Work screen (cleaned weight, milling, flour produced); charge posted once. 18 tests.
Not built: correct or cancel an entry, .
Done: payment screen (cash, flour, both; extra as credit). 19 tests.
Done: payment fields prefilled by weight (editable), address field, phone header, Roman font fix.
Done: customer history, clickable search, Paid label, New Wheat page with search and inline add customer, same-phone warning.
Done: fee on TOTAL wheat (SRS section 29), Mill settings and Rates pages, About, Pakistan time.
Done: Give Flour (partial pickups, advance confirm). 20 tests.
Done: encrypted backup and restore, safety copy, daily reminder, persistent storage request. 21 tests.
Done: cancel order and reverse payment or flour with a reason. 22 tests.
Done: receipt (print or save PDF, WhatsApp text). 23 tests.
Done: dashboard with period, power and customer filters; orders CSV for Excel; print. 25 tests.
Done: expenses, daily closing (both in backup). 26 tests.
Not built: other report types.
Done: edit customer, Deposit page (wheat waiting and flour held). 27 tests.
Done: 6-digit PIN, recovery code, growing delay, auto-lock after 10 minutes. 28 tests.
Done: supabase/migrations/001_init.sql with access rules, tested on local PostgreSQL 16 (not yet on Supabase).
Done: sign-in and sync code (tested with a fake server only, NOT yet against Supabase). Conflicts on customers, orders, settings and expenses are shown for a choice. Rate history is not synced.
Done: change solar/electricity before milling, pause and resume milling. 32 tests.
Sync confirmed working by the user. Done: staff function (add, block), role-based page hiding, change password. 35 tests; function NOT yet deployed or tried.
Done: buttons, tabs and menu follow the role; a blocked phone is wiped at its next connection (unsent entries are lost).
Done: 72-hour staff check-in; CSV reports (orders, payments, flour, expenses, balances).
Done: renamed to E-Chakki Khata with supplied logo, icons and colours; Privacy, Terms, License pages (need legal review).
Done: green app bar with shop owner name (Mill settings), new official palette.
Done: docs/DESIGN.md, advance flour at new wheat, Ready tab with WhatsApp/SMS, work counts on Home, first-run acceptance, animation switch.
Version 1 scope changed: online sync and staff accounts moved to future/. Done: design 4 look, Daliya with its own rates, customer filters, PIN keypad.
Note: flour and Daliya share one kg balance per customer.
Not built: flour entries table, settings and rates storage.
Skills: all 6 are in skills/. ui-ux-pro-max (MIT) from github.com/nextlevelbuilder/ui-ux-pro-max-skill; frontend-design from github.com/anthropics/skills (see each LICENSE).
Design note: design/ is a visual reference only; it has known logic and data bugs. The SRS wins.
