# Decision Policy — Monthly sourcing plan (Bearing Desk)
*Roltec Rolamentos, São Paulo (Sheet values illustrative, not company data). Version 1.0, December 2026. Thresholds from `summary.json` (built 2026-12-13).*

**1. Who decides, and by when.** The **Managing Director** approves each line's sourcing plan by the **5th working day of the month**, before any order is placed or core bought. The tool recommends and never orders. The Workshop Lead confirms the hours (Rule 6). Decisions and reasons are recorded in the Sheet `notes`.

**2. The numbers that count (from the big data).**
- *Demand and cover.* Expected demand = `avg_monthly_sales` × next month's season index (Comex Stat 2016–2025, I4). Index **≥ 1.05** = high season. Target cover **1.5 months**, or **2.0** in high season. Units needed = target × demand − stock, rounded up; none needed = **HOLD**.
- *Market price.* The new quote in US$/kg (`new_quote` ÷ `unit_weight_kg`, today's cross rate) is compared with the **premium-origin, sea-freight import price**, Dec 2023–Nov 2026 (I1, I2, change test). Above P75 = refurbish first and renegotiate.

| line | P25 / P50 / P75 US$/kg | sea freight+ins. | Jan index |
|---|---|---|---|
| ball_radial | 16.41 / 17.12 / 17.89 | 3.2% | 1.15 |
| ball_other | 13.95 / 15.63 / 16.80 | 3.1% | 1.10 |
| taper_radial | 13.37 / 14.13 / 15.42 | 3.4% | 1.17 |
| taper_other | 11.48 / 12.69 / 13.36 | 2.8% | 1.06 |
| spherical | 13.59 / 14.43 / 15.43 | 2.5% | 1.07 |
| needle | 22.23 / 23.22 / 24.94 | 1.7% | 1.17 |
| cyl_radial | 21.43 / 23.76 / 25.24 | 1.8% | 1.21 |
| cyl_other | 29.11 / 34.15 / 39.85 | 2.0% | 1.17 |

- *Options:* **REFURB n**, **NEW n**, a split, **HOLD**, or **BACK-ORDER n** (escalate).

**3. How the live source changes the advice.** Each question reads the Central Bank PTAX rate (latest bulletin) for the quote currency. NEW landed cost = quote × rate × (1 + freight %) × (1 + `import_tax_pct`); REFURB cost = `core_cost_brl` ÷ yield + `refurb_cost_brl`. A weaker real can switch a line from NEW to REFURB; each line shows its **switch rate**. **FX alert** when the rate ≥ 12-month average × (1 + P75 of past deviations): USD 5.5082, EUR 6.4724, JPY 0.0353. Past spikes did not reliably reverse within 3 months (55%, I5), so an alert never means "wait".

**4. Rehearsal columns and notes.** `test_fx_rate` replaces the live rate; `test_cores_available` replaces `cores_available`; both stay empty in normal use and any row using them is labelled. Note tags: **HOLD** (do not buy), **NO_REFURB** (new only), **PRIORITY** (first in the workshop queue). Other notes are shown and explained but never change the numbers.

**5. Choosing the option.** An option needs a margin ≥ **15%** (`min_margin_pct`). REFURB wins if allowed and its unit margin ≥ NEW's, or NEW is not allowed, or the quote is above P75; otherwise NEW if allowed; otherwise HOLD and escalate.

**6. Limited resource: workshop hours** (`workshop_hours_month`; usable cores = cores × yield). Queue: **PRIORITY** first, then **highest refurb advantage per hour** (refurb margin − the NEW margin it replaces, ÷ hours); tie-break **lowest stock cover**, then line A–Z. Whole units until hours or cores run out; the rest goes NEW if allowed, else BACK-ORDER.

**7. Covered, and not covered.** *Covered:* what-ifs on the exchange rate, the Sheet's simplified import-tax rate and workshop hours; selling prices, costs and margins; exchange-rate history and switch rates. *Not covered:* ICMS and customs rules (→ accountant or customs broker); whether a bearing is genuine (→ the brand's authorised distributor); a refurbished bearing's fitness for an application (→ Workshop Lead or manufacturer); credit or prices for one customer (→ Managing Director); exchange-rate forecasts. The tool says so, gives any related figure it has, and never guesses.
