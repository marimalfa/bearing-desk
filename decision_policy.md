# Decision Policy — Monthly sourcing plan (Bearing Desk)
*Roltec Rolamentos, São Paulo (Sheet values are illustrative, not company data). Version 1.0, December 2026. Thresholds from `summary.json` (built 2026-12-13).*

**1. Who decides, and by when.** The **Managing Director** (owner) approves the sourcing plan for each product line by the **5th working day of each month**, before any purchase order is placed or any used core is bought. The tool recommends; it never orders. The Workshop Lead confirms the hours in Rule 6. The decision and its reason are recorded in the Sheet `notes`.

**2. The numbers that count (thresholds from the big data).**
- *Demand and stock cover.* Expected demand next month = `avg_monthly_sales` × season index for that line and month (Comex Stat imports 2016–2025, I4). Next month is **high season** if the index is **≥ 1.05**. Target cover = **1.5 months** (normal) or **2.0 months** (high season). Units needed = target × expected demand − stock, rounded up. If none are needed, the line is **HOLD**.
- *Market price check.* The supplier's new quote is converted to US$ per kg (`new_quote` ÷ `unit_weight_kg`, at today's cross rate) and compared with the **premium-origin, sea-freight import price** for that line over the last 36 months (Dec 2023–Nov 2026; I1, I2 and change test):

| line | NCM | P25 / P50 / P75 US$/kg | sea freight+insurance | Jan season index |
|---|---|---|---|---|
| ball_radial | 84821010 | 16.41 / 17.12 / 17.89 | 3.2% | 1.15 |
| ball_other | 84821090 | 13.95 / 15.63 / 16.8 | 3.1% | 1.1 |
| taper_radial | 84822010 | 13.37 / 14.13 / 15.42 | 3.4% | 1.17 |
| taper_other | 84822090 | 11.48 / 12.69 / 13.36 | 2.8% | 1.06 |
| spherical | 84823000 | 13.59 / 14.43 / 15.43 | 2.5% | 1.07 |
| needle | 84824000 | 22.23 / 23.22 / 24.94 | 1.7% | 1.17 |
| cyl_radial | 84825010 | 21.43 / 23.76 / 25.24 | 1.8% | 1.21 |
| cyl_other | 84825090 | 29.11 / 34.15 / 39.85 | 2.0% | 1.17 |

  Above P75 = **above market** → refurbish first and renegotiate; below P25 = **below market**; otherwise within market.
- *Options the tool can recommend:* **REFURB n**, **NEW n**, a split (e.g. REFURB 7 + NEW 5), **HOLD**, or **BACK-ORDER n** (escalate).

**3. How the live source changes the advice.** At every question the tool reads the Central Bank of Brazil PTAX rate (latest bulletin) for the quote currency (USD, EUR, JPY). Landed cost of NEW = `new_quote` × rate × (1 + sea freight+insurance %) × (1 + `import_tax_pct`). Cost of REFURB per good unit = `core_cost_brl` ÷ yield + `refurb_cost_brl`. The option with the higher margin per unit wins (Rule 5), so a weaker real can switch a line from NEW to REFURB or below the minimum margin. For each line the tool shows the **switch rate** (where the two margins are equal). **FX alert** when the live rate ≥ 12-month average × (1 + P75 of past deviations): USD ≥ 5.5082, EUR ≥ 6.4724, JPY ≥ 0.0353. Because past spikes did not reliably reverse within 3 months (USD lower after 3 months in only 55% of cases, I5), an alert never means "wait": today's rate is used.

**4. Rehearsal columns and notes.** `test_fx_rate` replaces the live rate for that row; `test_cores_available` replaces `cores_available`. Both stay empty in normal use; any row using them is labelled REHEARSAL, and the answer must say so. In `notes`, three tags change the rules: **HOLD** (do not buy), **NO_REFURB** (new only, e.g. customer needs factory warranty), **PRIORITY** (first in the workshop queue). Any other note is shown to the Director and mentioned by the AI, but never changes the numbers.

**5. Choosing the option.** An option is allowed only if its margin ≥ **`min_margin_pct` (15%)**. REFURB is chosen when allowed and (its margin per unit ≥ NEW's, or NEW is not allowed, or the quote is above market P75). Otherwise NEW if allowed; otherwise HOLD and escalate.

**6. Limited resource: workshop hours** (`workshop_hours_month`, Settings tab; and usable cores = `cores_available` × yield). REFURB lines are served in this order: **PRIORITY** tag first, then **highest refurb advantage per workshop hour** (refurb margin minus the NEW margin it replaces, or minus nothing if NEW is not allowed, divided by `refurb_hours`); tie-break: **lowest stock cover**, then line_id A–Z. Each line gets whole units until hours or usable cores run out; the rest becomes NEW if allowed, otherwise BACK-ORDER and escalate.

**7. Covered, and not covered.** *Covered with the data the tool has:* what-ifs on the exchange rate, the import-tax rate (the Sheet's single, simplified rate) and workshop hours; our selling prices, costs and margins per line; exchange-rate history and each line's switch rate (never a forecast); product lines in the summary. *Not covered – where those questions go:* detailed tax and customs rules such as ICMS rates and credits (→ accountant / customs broker); whether a used core or a new bearing is genuine (→ the brand's authorised distributor); technical fitness of a refurbished bearing for an application (→ Workshop Lead / manufacturer engineering); credit or prices for a specific customer (→ Managing Director); exchange-rate forecasts; product lines not in the summary. The tool says "not covered", gives any related figure it does have, and never guesses.
