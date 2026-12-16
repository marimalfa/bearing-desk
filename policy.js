/* Bearing Desk - Decision Policy engine (code computes; the AI only explains).
   Implements the numbered rules of the Decision Policy (docs/decision_policy.md).
   Pure function: same inputs -> same plan. Used by index.html and by tests/test_policy.js. */
(function (root) {
  'use strict';
  const TAGS = ['HOLD', 'NO_REFURB', 'PRIORITY'];
  const CURRENCIES = ['USD', 'EUR', 'JPY'];

  // Sheet numbers may arrive as text; blank means "not set"
  function num(v) {
    if (v === null || v === undefined) return null;
    let s = String(v).trim().replace(/[R$€¥\s]/g, '');
    if (s === '') return null;
    // Works for English and Brazilian Sheet locales (the Sheet has no thousands separators):
    // 1.07 / 1,07 -> 1.07 ; 0,0356 -> 0.0356 ; if both appear, the last one is the decimal mark (6.500,5 or 6,500.5 -> 6500.5)
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  const r2 = x => (x === null || !Number.isFinite(x)) ? null : Math.round(x * 100) / 100;
  const r4 = x => (x === null || !Number.isFinite(x)) ? null : Math.round(x * 10000) / 10000;
  function tagsIn(notes) {
    const up = String(notes || '').toUpperCase();
    return TAGS.filter(t => new RegExp(`(^|[^A-Z_])${t}([^A-Z_]|$)`).test(up));
  }
  function nextMonth(today) {
    // today: 'YYYY-MM-DD' in America/Sao_Paulo; orders placed now arrive next month
    const m = Number(String(today).slice(5, 7));
    return m === 12 ? 1 : m + 1;
  }

  function computePlan({ units, settings, summary, fx, today, whatIf }) {
    const S = {
      workshop_hours_month: num(settings.workshop_hours_month),
      target_cover_months: num(settings.target_cover_months),
      high_season_cover_months: num(settings.high_season_cover_months),
      min_margin_pct: num(settings.min_margin_pct),
      import_tax_pct: num(settings.import_tax_pct),
    };
    // what-ifs on a setting (import tax %, workshop hours) replace that setting for the scenario only
    if (whatIf && whatIf.kind === 'tax') S.import_tax_pct = whatIf.value;
    if (whatIf && whatIf.kind === 'hours') S.workshop_hours_month = whatIf.value;
    const missing = Object.entries(S).filter(([, v]) => v === null).map(([k]) => k);
    if (missing.length) throw new Error('Settings tab is missing: ' + missing.join(', '));
    const nm = nextMonth(today);
    const hsIdx = summary.policy_constants.high_season_index;
    const warnings = [];
    const rows = units.map(u => {
      const id = String(u.line_id || '').trim();
      const L = summary.lines[id];
      const out = { line_id: id, product_line: u.product_line, example_part: u.example_part, notes: u.notes || '', flags: [], reasons: [] };
      if (!L) { out.action = 'NOT COVERED'; out.reasons.push(`line_id "${id}" has no match in the big-data summary (Rule 7)`); warnings.push(out.reasons[0]); return out; }
      const v = k => num(u[k]);
      const cur = String(u.quote_currency || '').trim().toUpperCase();
      if (!CURRENCIES.includes(cur)) { out.action = 'NOT COVERED'; out.reasons.push(`quote_currency "${cur}" not supported (USD, EUR, JPY)`); return out; }
      const tags = tagsIn(u.notes); out.tags = tags;

      // Rule 3 - live value (or rehearsal / what-if override) for this row
      const testFx = v('test_fx_rate');
      let fxRate = fx[cur] && fx[cur].rate, fxSource = fx[cur] ? `${fx[cur].source} ${fx[cur].bulletin || ''} ${fx[cur].time || ''}`.trim() : 'missing';
      if (whatIf && whatIf.kind === 'fx' && whatIf.currency === cur) { fxRate = whatIf.rate; fxSource = `WHAT-IF from the question (${cur} = ${whatIf.rate})`; out.flags.push('WHAT-IF'); }
      if (whatIf && whatIf.kind === 'tax') out.flags.push(`WHAT-IF: import tax ${whatIf.value}%`);
      if (testFx !== null) { fxRate = testFx; fxSource = 'REHEARSAL test_fx_rate (Sheet)'; out.flags.push('REHEARSAL: test_fx_rate'); }
      if (!fxRate) { out.action = 'NO ADVICE'; out.reasons.push(`no ${cur} exchange rate available - live source down (Rule 3)`); return out; }
      const usdRate = (cur === 'USD') ? fxRate : (fx.USD && fx.USD.rate);

      // Rule 2 - demand, season (big data) and stock cover
      const seasonIdx = L.season_index[String(nm)] ?? L.season_index[nm];
      const high = seasonIdx >= hsIdx;
      const target = high ? S.high_season_cover_months : S.target_cover_months;
      const demand = v('avg_monthly_sales') * seasonIdx;
      const stock = v('stock_units');
      const cover = demand > 0 ? stock / demand : Infinity;
      const need = Math.max(0, Math.ceil(target * demand - stock - 1e-9));
      Object.assign(out, { next_month: nm, season_index: seasonIdx, high_season: high, target_cover_months: target,
        expected_demand: r2(demand), stock_units: stock, cover_months: r2(cover), need_units: need });

      // Rule 2 - market benchmark (big data): supplier quote in US$/kg vs premium sea-freight P25/P75
      const quote = v('new_quote'), w = v('unit_weight_kg');
      const quoteUsd = cur === 'USD' ? quote : (usdRate ? quote * fxRate / usdRate : null);
      const quoteUsdKg = quoteUsd !== null && w ? quoteUsd / w : null;
      const p25 = L.sea_premium_usd_kg_p25, p50 = L.sea_premium_usd_kg_p50, p75 = L.sea_premium_usd_kg_p75;
      const band = quoteUsdKg === null ? 'unknown' : quoteUsdKg > p75 ? 'above' : quoteUsdKg < p25 ? 'below' : 'within';
      Object.assign(out, { quote_currency: cur, new_quote: quote, fx_rate: r4(fxRate), fx_source: fxSource,
        quote_usd_per_kg: r2(quoteUsdKg), bench_p25: p25, bench_p50: p50, bench_p75: p75, market_band: band,
        max_quote_in_band_usd: r2(p75 * w) });

      // Rule 3 - landed cost of NEW at today's rate vs cost of REFURB
      const freight = L.freight_ins_pct_sea;
      const k = (1 + freight / 100) * (1 + S.import_tax_pct / 100);
      const sellNew = v('sell_price_new_brl'), sellRef = v('sell_price_refurb_brl');
      const newCost = quote * fxRate * k, newMargin = sellNew - newCost, newPct = newMargin / sellNew * 100;
      const yieldPct = v('refurb_yield_pct');
      const refCost = v('core_cost_brl') / (yieldPct / 100) + v('refurb_cost_brl');
      const refMargin = sellRef - refCost, refPct = refMargin / sellRef * 100;
      const testCores = v('test_cores_available');
      const cores = testCores !== null ? testCores : v('cores_available');
      if (testCores !== null) out.flags.push('REHEARSAL: test_cores_available');
      const maxRefUnits = Math.floor(cores * yieldPct / 100 + 1e-9);
      // the Sheet inputs behind every number, passed on so the explanation never has to infer them
      Object.assign(out, { unit_weight_kg: w, avg_monthly_sales: v('avg_monthly_sales'), sell_price_new_brl: sellNew, sell_price_refurb_brl: sellRef,
        core_cost_brl: v('core_cost_brl'), refurb_cost_brl: v('refurb_cost_brl'), refurb_yield_pct: yieldPct, cores_available_sheet: v('cores_available') });
      Object.assign(out, { freight_ins_pct: freight, import_tax_pct: S.import_tax_pct,
        new_landed_brl: r2(newCost), new_margin_brl: r2(newMargin), new_margin_pct: r2(newPct),
        refurb_unit_cost_brl: r2(refCost), refurb_margin_brl: r2(refMargin), refurb_margin_pct: r2(refPct),
        refurb_hours_per_unit: v('refurb_hours'), cores_available_used: cores, max_refurb_units: maxRefUnits,
        refurb_margin_per_hour: r2(refMargin / v('refurb_hours')) });
      // value of one workshop hour = extra margin vs the fallback (NEW if allowed, otherwise nothing)
      out.refurb_advantage_per_hour = r2((refMargin - (newPct >= S.min_margin_pct ? newMargin : 0)) / v('refurb_hours'));
      // reversing conditions (Rule 3): exchange rate at which NEW and REFURB margins are equal, and NEW margin floor
      // when the quote is above market P75, REFURB is preferred whatever the rate; the reversing condition is then the quote (max_quote_in_band_usd)
      out.fx_switch = (tags.includes('NO_REFURB') || band === 'above') ? null : r4((sellNew - refMargin) / (quote * k));
      out.fx_new_floor = r4(sellNew * (1 - S.min_margin_pct / 100) / (quote * k));
      if (fx[cur] && fx[cur].rate && summary.fx[cur] && testFx === null && !(whatIf && whatIf.kind === 'fx' && whatIf.currency === cur) && fx[cur].rate >= summary.fx[cur].alert_rate)
        out.flags.push(`FX ALERT: ${cur} ${fx[cur].rate} >= ${summary.fx[cur].alert_rate} (12-month avg x (1+P75))`);

      // Rules 4-5 - notes tags and option choice
      out.new_ok = newPct >= S.min_margin_pct;
      out.refurb_ok = !tags.includes('NO_REFURB') && refPct >= S.min_margin_pct && maxRefUnits >= 1;
      if (tags.includes('HOLD')) { out.choice = 'HOLD'; out.reasons.push('notes tag HOLD (Rule 4)'); }
      else if (need === 0) { out.choice = 'HOLD'; out.reasons.push(`stock covers ${r2(cover)} months >= target ${target} (Rule 2)`); }
      else if (out.refurb_ok && (refMargin >= newMargin || !out.new_ok || band === 'above')) {
        out.choice = 'REFURB';
        out.reasons.push(band === 'above' ? `new quote US$${r2(quoteUsdKg)}/kg is above market P75 US$${p75}/kg - refurbish first, renegotiate (Rule 2)`
          : !out.new_ok ? `new margin ${r2(newPct)}% below minimum ${S.min_margin_pct}% (Rule 5)`
          : `refurb margin R$${r2(refMargin)} >= new margin R$${r2(newMargin)} per unit (Rule 5)`);
      } else if (out.new_ok) {
        out.choice = 'NEW';
        out.reasons.push(tags.includes('NO_REFURB') ? 'notes tag NO_REFURB (Rule 4)'
          : !out.refurb_ok ? (maxRefUnits < 1 ? 'no usable cores available (Rule 6)' : `refurb margin ${r2(refPct)}% below minimum (Rule 5)`)
          : `new margin R$${r2(newMargin)} > refurb margin R$${r2(refMargin)} per unit (Rule 5)`);
      } else { out.choice = 'HOLD'; out.reasons.push(`neither option reaches ${S.min_margin_pct}% margin - escalate to the Director (Rule 5)`); out.flags.push('ESCALATE'); }
      return out;
    });

    // Rule 6 - share workshop hours: PRIORITY first, then refurb advantage per hour (desc), tie-break lower cover, then line_id
    let hoursLeft = S.workshop_hours_month;
    const queue = rows.filter(r => r.choice === 'REFURB').sort((a, b) =>
      (b.tags.includes('PRIORITY') - a.tags.includes('PRIORITY')) || (b.refurb_advantage_per_hour - a.refurb_advantage_per_hour) ||
      (a.cover_months - b.cover_months) || a.line_id.localeCompare(b.line_id));
    const allocation = [];
    queue.forEach((r, i) => {
      const want = Math.min(r.need_units, r.max_refurb_units);
      const units = Math.max(0, Math.min(want, Math.floor((hoursLeft + 1e-9) / r.refurb_hours_per_unit)));
      hoursLeft -= units * r.refurb_hours_per_unit;
      r.refurb_units = units; r.queue_position = i + 1;
      allocation.push({ position: i + 1, line_id: r.line_id, priority: r.tags.includes('PRIORITY'), advantage_per_hour: r.refurb_advantage_per_hour, margin_per_hour: r.refurb_margin_per_hour,
        wanted_units: want, refurb_units: units, hours_used: r2(units * r.refurb_hours_per_unit), hours_left_after: r2(hoursLeft) });
      if (units < r.need_units) {
        const rest = r.need_units - units;
        const why = units < want ? 'workshop hours ran out' : 'not enough usable cores';
        if (r.new_ok) { r.new_units = rest; r.reasons.push(`${rest} units as NEW because ${why} (Rule 6)`); }
        else { r.hold_units = rest; r.reasons.push(`${rest} units back-ordered because ${why} and new margin is below minimum (Rule 6)`); r.flags.push('ESCALATE'); }
      }
    });
    rows.forEach(r => {
      if (r.choice === 'NEW') r.new_units = r.need_units;
      const parts = [];
      if (r.refurb_units) parts.push(`REFURB ${r.refurb_units}`);
      if (r.new_units) parts.push(`NEW ${r.new_units}`);
      if (r.hold_units) parts.push(`BACK-ORDER ${r.hold_units}`);
      if (!r.action) r.action = parts.length ? parts.join(' + ') : 'HOLD';
      if (r.new_units && r.market_band === 'above') r.flags.push(`RENEGOTIATE: quote above market P75 (max ~US$${r.max_quote_in_band_usd} per unit)`);
      if (r.notes && !(r.tags || []).length) r.reasons.push(`note (no tag, shown for the Director): "${r.notes}" (Rule 4)`);
    });
    return { next_month: nm, settings: S, hours_total: S.workshop_hours_month, hours_used: r2(S.workshop_hours_month - hoursLeft),
             hours_left: r2(hoursLeft), allocation, rows, warnings };
  }

  // What-ifs from the question, clearly labelled and never the live answer:
  //   "what if the euro is 6.45?"  "what if import tax is 30%?"  "what if we had 120 workshop hours?"
  function parseWhatIf(q) {
    const s = String(q || '');
    if (!/\b(what if|e se|if|suppose|scenario|with)\b/i.test(s)) return null;
    const n = x => Number(String(x).replace(',', '.'));
    let m = s.match(/\b(import\s*tax(?:es)?|taxes|tax|imposto[s]?)\b[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*%?/i);
    if (m) return { kind: 'tax', value: n(m[2]) };
    m = s.match(/(\d+(?:[.,]\d+)?)\s*(?:workshop\s*)?(?:hours|hrs|h|horas)\b/i) || s.match(/\b(?:workshop|oficina)\b[^0-9]{0,25}(\d+(?:[.,]\d+)?)/i);
    if (m && /hour|hrs|\bh\b|horas|workshop|oficina/i.test(s)) return { kind: 'hours', value: n(m[1]) };
    m = s.match(/\b(usd|dollar|d[oó]lar|eur|euro|jpy|yen|iene)s?\b[^0-9]{0,25}(\d+(?:[.,]\d+)?)/i);
    if (!m) return null;
    const c = m[1].toLowerCase();
    const currency = /^(usd|dollar|d[oó]lar)$/.test(c) ? 'USD' : /^(eur|euro)$/.test(c) ? 'EUR' : 'JPY';
    return { kind: 'fx', currency, rate: n(m[2]) };
  }

  const api = { computePlan, parseWhatIf, num, tagsIn, nextMonth };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BearingPolicy = api;
})(typeof window !== 'undefined' ? window : globalThis);
