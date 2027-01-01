---
name: mian-chakki-srs
description: Business rules of the Mian Chakki flour mill app. Use for any work on rates, fees, flour, payments, tokens, orders, balances or roles.
---

Product name: E-Chakki Khata. Tagline: Har Dane Ka Mukammal Hisab. Colours: forest green #03561C, deep green #024414, gold #EE9F05, leaf green #277535, cream #FEF9E6.

Full rules: docs/SRS.md. If this summary differs, the SRS wins. Never invent a rule; ask.

- Token: permanent per customer, unique per mill, auto = highest + 1, editable; refuse duplicates.
- Rates per maund (40 kg, editable), examples: solar 250 PKR/3 kg, cleaning 350/4; electricity 300/3.5, cleaning 420/4.5. Each order keeps a snapshot.
- Billable weight: the TOTAL wheat received, with or without cleaning; final at intake. Cleaned weight is a record shown to the customer only. This overrides older SRS text.
- A fee is settled once: cash share + flour share = billable weight.
- Money in integer paisa (round to rupee), weight in integer grams (flour fee to 10 g).
- Flour balance = produced - fee - given + returned +/- adjustments.
- Issuing above balance needs Advance confirmation. No overpayment without recorded customer credit.
- Entries are append-only; correct by reversal. One operation ID per save.
- Every work screen shows token, name, phone and confirms before saving.
