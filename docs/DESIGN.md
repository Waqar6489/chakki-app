# E-Chakki Khata: design and system (read before changing UI or flow)
Order of authority: SRS (latest section wins) > this file > Stitch screens (looks only).

## Look
- Colours: primary #03561C, deep #024414, gold #EE9F05 (dark text only), leaf #277535 (flour), page #FEF9E6, soft #FDF6DA, cards #FFFFFF, wheat #D6D3A3, text #17251B / #647067, error text #B23434.
- Poppins headings, Inter body, Noto Nastaliq for Urdu. Body 16px, controls 48px.
- Green app bar: mill, owner, greeting and time, bell, language.
- Phone bottom bar (Home, Work, Customers, Money, More); tablet rail; desktop sidebar.

## Motion
press 120ms; page 220ms; panel 320ms; saved tick 400ms. The skippable cold-start splash follows local-data and logo readiness, rotates the full chakki grinding face once every 2.5 seconds while keeping the surrounding artwork, side/base and center handle stationary, fills its progress bar from 0 to 100% over the same 4-second minimum display window, and exits only after that window and startup readiness complete. It does not replay on internal navigation. Easing cubic-bezier(.2,0,0,1). Off with "Animations" switch or reduced motion. Money and weights never animate.

## Workflow
1. Customer (permanent token).
2. New wheat: kg, solar/electricity, cleaning, optional advance flour. Fee on TOTAL wheat.
3. Work: Cleaning (record cleaned kg) > Milling (flour produced) > Ready (WhatsApp/SMS message).
4. Money: cash, flour or both; extra cash is credit only after confirmation.
5. Give flour, in parts if wanted. Balance = produced - fee - given (advance included).
6. Receipt, dashboard, daily closing, backup.

## System
React + TypeScript PWA. Screens (src/ui) > data (src/data, Dexie) > rules (src/domain). Append-only money and flour entries; outbox; Supabase sync with row-level security; staff Edge Function.

## Screens in the app
Home, Customers, profile, add/edit, New wheat, Work, Money, Give flour, Deposit, Receipt, Dashboard, Expenses, Closing, Staff, PIN, Account, Backup, Mill settings, Rates, About, Privacy, Terms, License.

## Stitch points NOT to copy
- "Final fee uses cleaned weight": wrong; fee is on total wheat.
- Default PIN 123456: unsafe; the owner always chooses a PIN.
- Sample names, figures and dates.

## Not built yet
Daliya (needs its own rates), payment method (Bank/Easypaisa/JazzCash), separate deposit balance, graphs, PDF file export, opening balances, automatic online backup.
