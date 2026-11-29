// Data + HTML for bank-style PDF statements.
import {
    format, differenceInCalendarDays, startOfDay, startOfWeek, startOfMonth,
    addDays, addWeeks, addMonths, isBefore,
} from 'date-fns';
import { supabase } from '../lib/supabase';
import { buildColors } from '../constant/Palettes';

export const STATEMENT_TYPES = [
    { id: 'all', label: 'All' },
    { id: 'income', label: 'Income' },
    { id: 'expense', label: 'Expense' },
    { id: 'transfer', label: 'Transfers' },
];

/**
 * Loads the user's transactions for a statement.
 * @param {{ start: Date, end: Date, type: 'all'|'income'|'expense'|'transfer', categories: string[] }} filters
 */
export async function fetchStatementData({ start, end, type = 'all', categories = [] }) {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError) throw userError;
    if (!user) throw new Error('You need to be signed in to create a statement.');

    const from = start.toISOString();
    const to = end.toISOString();
    const wantIncome = type === 'all' || type === 'income';
    const wantExpense = type === 'all' || type === 'expense';
    // Transfers have no category, so they're left out when categories are chosen
    const wantTransfer = (type === 'all' || type === 'transfer') && categories.length === 0;

    const range = (q) => q.eq('user_id', user.id).gte('created_at', from).lte('created_at', to);
    const none = Promise.resolve({ data: [], error: null });

    // Loans are shown in their own section of "All" statements (never in income/expense)
    const wantLoans = type === 'all' && categories.length === 0;
    const optional = (q) => q.then((r) => (r.error ? { data: [], error: null } : r)); // tables may not exist on old databases

    const [exp, inc, trf, wal, cat, lns, lps] = await Promise.all([
        wantExpense ? range(supabase.from('expenses').select('*')) : none,
        wantIncome ? range(supabase.from('income').select('*')) : none,
        wantTransfer ? range(supabase.from('transfers').select('*')) : none,
        supabase.from('wallets').select('id, name').eq('user_id', user.id),
        supabase.from('categories').select('name, color, type').eq('user_id', user.id),
        wantLoans ? optional(range(supabase.from('loans').select('*'))) : none,
        wantLoans ? optional(range(supabase.from('loan_payments').select('*, loans(person)'))) : none,
    ]);
    for (const r of [exp, inc, trf, wal, cat]) if (r.error) throw r.error;

    const walletName = Object.fromEntries((wal.data || []).map((w) => [w.id, w.name]));
    const inCategories = (c) => categories.length === 0 || categories.includes(c);

    const rows = [
        ...(exp.data || []).filter((e) => inCategories(e.category)).map((e) => ({
            id: e.id, kind: 'expense', date: e.created_at, category: e.category || 'Uncategorised',
            details: e.description || e.category || 'Expense', wallet: walletName[e.wallet_id] || e.wallet || '—',
            amount: Number(e.amount) || 0,
        })),
        ...(inc.data || []).filter((i) => inCategories(i.category)).map((i) => ({
            id: i.id, kind: 'income', date: i.created_at, category: i.category || 'Uncategorised',
            details: i.description || i.category || 'Income', wallet: walletName[i.wallet_id] || i.wallet || '—',
            amount: Number(i.amount) || 0,
        })),
        ...(trf.data || []).map((t) => ({
            id: t.id, kind: 'transfer', date: t.created_at, category: 'Transfer',
            details: t.description || 'Wallet transfer',
            wallet: `${walletName[t.from_wallet_id] || '—'} → ${walletName[t.to_wallet_id] || '—'}`,
            amount: Number(t.amount) || 0,
        })),
    ].sort((a, b) => new Date(a.date) - new Date(b.date));

    const totalIncome = rows.filter((r) => r.kind === 'income').reduce((s, r) => s + r.amount, 0);
    const totalExpense = rows.filter((r) => r.kind === 'expense').reduce((s, r) => s + r.amount, 0);
    const totalTransfer = rows.filter((r) => r.kind === 'transfer').reduce((s, r) => s + r.amount, 0);

    // Breakdown by category (income and expense separately)
    const breakdownMap = {};
    rows.filter((r) => r.kind !== 'transfer').forEach((r) => {
        const key = `${r.kind}:${r.category}`;
        breakdownMap[key] = breakdownMap[key] || { kind: r.kind, category: r.category, count: 0, total: 0 };
        breakdownMap[key].count += 1;
        breakdownMap[key].total += r.amount;
    });
    const categoryColors = Object.fromEntries((cat.data || []).map((c) => [c.name, c.color]));
    const breakdown = Object.values(breakdownMap)
        .map((b) => ({ ...b, color: categoryColors[b.category] || null }))
        .sort((a, b) => (a.kind === b.kind ? b.total - a.total : a.kind === 'income' ? -1 : 1));

    const loanEvents = [
        ...(lns.data || []).map((l) => ({
            date: l.created_at,
            person: l.person,
            event: l.direction === 'lent' ? 'Lent' : 'Borrowed',
            out: l.direction === 'lent',
            wallet: walletName[l.wallet_id] || '—',
            amount: Number(l.amount) || 0,
            note: l.description || '',
        })),
        ...(lps.data || []).map((p) => ({
            date: p.created_at,
            person: p.loans?.person || '—',
            event: p.direction === 'lent' ? 'Paid back to you' : 'You paid back',
            out: p.direction === 'borrowed',
            wallet: walletName[p.wallet_id] || '—',
            amount: Number(p.amount) || 0,
            note: p.note || '',
        })),
    ].sort((a, b) => new Date(a.date) - new Date(b.date));

    return {
        loanEvents,
        user: {
            name: user.user_metadata?.username || user.email?.split('@')[0] || 'SpendWise user',
            email: user.email || '',
        },
        rows,
        totals: { income: totalIncome, expense: totalExpense, transfer: totalTransfer, net: totalIncome - totalExpense },
        breakdown,
    };
}

const esc = (v) =>
    String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const money = (symbol, n) =>
    `${symbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// File name for saved statements, e.g. SpendWise_01-Nov-2026_to_30-Nov-2026.pdf
export const statementFileName = (start, end) =>
    `SpendWise_${format(start, 'dd-MMM-yyyy')}_to_${format(end, 'dd-MMM-yyyy')}.pdf`;


// ---------- Charts (inline SVG so they render the same in expo-print and browsers) ----------

const FALLBACK_COLORS = ['#0D9488', '#F59E0B', '#6366F1', '#E11D48', '#0EA5E9', '#22C55E', '#A855F7', '#F97316', '#14B8A6', '#64748B'];

const polar = (cx, cy, r, angle) => [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];

/** Donut chart with a legend. items: [{ label, value, color }] */
function buildPieSvg(items, { title, total, currencySymbol }) {
    const data = items.filter((i) => i.value > 0);
    if (!data.length) return '';
    const size = 180, cx = 90, cy = 90, r = 80, inner = 50;
    const sum = data.reduce((s, i) => s + i.value, 0);
    let angle = -Math.PI / 2;
    const slices = data.map((item, idx) => {
        const color = item.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
        const frac = item.value / sum;
        if (frac >= 0.9999) {
            return `<circle cx="${cx}" cy="${cy}" r="${(r + inner) / 2}" fill="none" stroke="${color}" stroke-width="${r - inner}" />`;
        }
        const a0 = angle, a1 = angle + frac * Math.PI * 2;
        angle = a1;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
        const [ix1, iy1] = polar(cx, cy, inner, a1), [ix0, iy0] = polar(cx, cy, inner, a0);
        return `<path d="M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} L${ix1.toFixed(2)},${iy1.toFixed(2)} A${inner},${inner} 0 ${large} 0 ${ix0.toFixed(2)},${iy0.toFixed(2)} Z" fill="${color}" stroke="#fff" stroke-width="1.5" />`;
    }).join('');

    const legend = data.map((item, idx) => {
        const color = item.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
        const pct = ((item.value / sum) * 100).toFixed(0);
        return `<div class="legend-row"><span class="dot" style="background:${esc(color)}"></span><span class="legend-name">${esc(item.label)}</span><span class="legend-val">${pct}%</span></div>`;
    }).join('');

    return `
    <div class="chart-card">
      <div class="chart-title">${esc(title)}</div>
      <div class="pie-wrap">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          ${slices}
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="9" fill="#64748b">Total</text>
          <text x="${cx}" y="${cy + 11}" text-anchor="middle" font-size="12" font-weight="800" fill="#0f172a">${esc(money(currencySymbol, total))}</text>
        </svg>
        <div class="legend">${legend}</div>
      </div>
    </div>`;
}

/** Picks day / week / month buckets depending on the statement length. */
function makeBuckets(start, end) {
    const days = differenceInCalendarDays(end, start) + 1;
    const buckets = [];
    if (days <= 31) {
        for (let d = startOfDay(start); !isBefore(end, d); d = addDays(d, 1)) {
            buckets.push({ from: d, to: addDays(d, 1), label: format(d, 'd'), sub: format(d, 'MMM') });
        }
        return { buckets, unit: 'Daily' };
    }
    if (days <= 120) {
        for (let d = startOfWeek(start, { weekStartsOn: 1 }); !isBefore(end, d); d = addWeeks(d, 1)) {
            buckets.push({ from: d, to: addWeeks(d, 1), label: format(d, 'd MMM'), sub: '' });
        }
        return { buckets, unit: 'Weekly' };
    }
    for (let d = startOfMonth(start); !isBefore(end, d); d = addMonths(d, 1)) {
        buckets.push({ from: d, to: addMonths(d, 1), label: format(d, 'MMM'), sub: format(d, 'yy') });
    }
    return { buckets, unit: 'Monthly' };
}

// Axis maximum that splits into 4 round steps (e.g. 0, 1k, 2k, 3k, 4k)
const niceMax = (v) => {
    if (v <= 0) return 4;
    const raw = v / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / p;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
    return step * 4;
};

const shortMoney = (symbol, v) => {
    if (v >= 1e6) return `${symbol}${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
    if (v >= 1e3) return `${symbol}${(v / 1e3).toFixed(1).replace(/\.0$/, '')}k`;
    if (v > 0 && v < 10) return `${symbol}${v.toFixed(1).replace(/\.0$/, '')}`;
    return `${symbol}${Math.round(v)}`;
};

/** Grouped bar chart over time. series: [{ key, label, color }] */
function buildBarSvg(rows, start, end, series, currencySymbol) {
    if (!rows.length) return '';
    const { buckets, unit } = makeBuckets(start, end);
    const values = buckets.map((b) => {
        const v = {};
        series.forEach((s) => { v[s.key] = 0; });
        rows.forEach((r) => {
            const t = new Date(r.date);
            if (t >= b.from && t < b.to && v[r.kind] !== undefined) v[r.kind] += r.amount;
        });
        return v;
    });
    const max = niceMax(Math.max(...values.flatMap((v) => series.map((s) => v[s.key]))));

    const W = 700, H = 250, padL = 46, padR = 10, padT = 22, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const groupW = plotW / buckets.length;
    const barW = Math.max(2, Math.min(22, (groupW * 0.72) / series.length));
    const y = (v) => padT + plotH - (v / max) * plotH;

    const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
        const yy = y(max * f);
        return `<line x1="${padL}" x2="${W - padR}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="#eef2f6" />
                <text x="${padL - 6}" y="${(yy + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="#94a3b8">${esc(shortMoney(currencySymbol, max * f))}</text>`;
    }).join('');

    // Only label every n-th bucket so labels never overlap
    const every = Math.ceil(buckets.length / 16);
    // Print the amount above each bar when there are few enough bars to stay readable
    const nonZeroBars = values.reduce((n, v) => n + series.filter((s) => v[s.key] > 0).length, 0);
    const showValues = nonZeroBars <= 24;
    const bars = buckets.map((b, i) => {
        const gx = padL + i * groupW + (groupW - barW * series.length) / 2;
        const rects = series.map((s, si) => {
            const v = values[i][s.key];
            if (v <= 0) return '';
            const top = y(v);
            const h = Math.max(1, padT + plotH - top);
            const bx = gx + si * barW;
            const valueLabel = showValues
                ? `<text x="${(bx + (barW - 1) / 2).toFixed(1)}" y="${(top - 4).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="${s.color}">${esc(shortMoney(currencySymbol, v))}</text>`
                : '';
            return `<rect x="${bx.toFixed(1)}" y="${top.toFixed(1)}" width="${(barW - 1).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${s.color}" />${valueLabel}`;
        }).join('');
        const label = i % every === 0
            ? `<text x="${(padL + i * groupW + groupW / 2).toFixed(1)}" y="${H - padB + 13}" text-anchor="middle" font-size="8.5" fill="#64748b">${esc(b.label)}</text>${b.sub && (i === 0 || b.sub !== buckets[i - every]?.sub) ? `<text x="${(padL + i * groupW + groupW / 2).toFixed(1)}" y="${H - padB + 24}" text-anchor="middle" font-size="7.5" fill="#94a3b8">${esc(b.sub)}</text>` : ''}`
            : '';
        return rects + label;
    }).join('');

    const legend = series.map((s) => `<span class="legend-inline"><span class="dot" style="background:${s.color}"></span>${esc(s.label)}</span>`).join('');

    return `
    <div class="chart-card full">
      <div class="chart-title">${unit} ${series.length > 1 ? 'money in vs out' : series[0].label.toLowerCase()}<span class="chart-legend">${legend}</span></div>
      <svg width="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${grid}
        <line x1="${padL}" x2="${W - padR}" y1="${padT + plotH}" y2="${padT + plotH}" stroke="#cbd5e1" />
        ${bars}
      </svg>
    </div>`;
}

function buildLoansHtml(events, currencySymbol, c) {
    if (!events.length) return '';
    const out = events.filter((e) => e.out).reduce((s, e) => s + e.amount, 0);
    const back = events.filter((e) => !e.out).reduce((s, e) => s + e.amount, 0);
    return `
      <h2>Loans <span style="text-transform:none;letter-spacing:0;font-weight:500;color:#94a3b8">· not counted as income or expense</span></h2>
      <table>
        <thead><tr><th style="width:15%">Date</th><th>Person</th><th style="width:20%">Event</th><th style="width:18%">Wallet</th><th class="num" style="width:15%">Amount</th></tr></thead>
        <tbody>
          ${events.map((e, i) => `<tr class="${i % 2 ? 'alt' : ''}">
            <td class="nowrap">${esc(format(new Date(e.date), 'dd MMM yyyy'))}</td>
            <td>${esc(e.person)}${e.note ? `<div class="muted">${esc(e.note)}</div>` : ''}</td>
            <td>${esc(e.event)}</td>
            <td>${esc(e.wallet)}</td>
            <td class="num" style="color:${e.out ? c.expense : c.income}">${e.out ? '−' : '+'}${esc(money(currencySymbol, e.amount))}</td>
          </tr>`).join('')}
        </tbody>
        <tfoot><tr><td colspan="4">Out of wallets / back into wallets</td><td class="num">${esc(money(currencySymbol, out))} / ${esc(money(currencySymbol, back))}</td></tr></tfoot>
      </table>`;
}

function buildChartsHtml({ rows, breakdown, totals, start, end, type, currencySymbol, c }) {
    if (!rows.length) return '';
    const pies = [];
    const expenseItems = breakdown.filter((b) => b.kind === 'expense').map((b) => ({ label: b.category, value: b.total, color: b.color }));
    const incomeItems = breakdown.filter((b) => b.kind === 'income').map((b) => ({ label: b.category, value: b.total, color: b.color }));
    if (expenseItems.length) pies.push(buildPieSvg(expenseItems, { title: 'Spending by category', total: totals.expense, currencySymbol }));
    if (incomeItems.length) pies.push(buildPieSvg(incomeItems, { title: 'Income by category', total: totals.income, currencySymbol }));
    if (type === 'transfer') {
        const byRoute = {};
        rows.forEach((r) => { byRoute[r.wallet] = (byRoute[r.wallet] || 0) + r.amount; });
        pies.push(buildPieSvg(Object.entries(byRoute).map(([label, value]) => ({ label, value })), { title: 'Transfers by wallet', total: totals.transfer, currencySymbol }));
    }

    const series = [
        (type === 'all' || type === 'income') && totals.income > 0 && { key: 'income', label: 'Money in', color: c.income },
        (type === 'all' || type === 'expense') && totals.expense > 0 && { key: 'expense', label: 'Money out', color: c.expense },
        type === 'transfer' && { key: 'transfer', label: 'Transfers', color: c.transfer },
    ].filter(Boolean);
    const bar = series.length ? buildBarSvg(rows, start, end, series, currencySymbol) : '';

    return `
    <div class="charts">
      <h2>Charts</h2>
      ${pies.length ? `<div class="chart-row">${pies.join('')}</div>` : ''}
      ${bar}
    </div>`;
}

/** Builds a printable A4 HTML statement. */
export function buildStatementHtml({ data, start, end, type, categories, currencySymbol, colors }) {
    const { user, rows, totals, breakdown } = data;
    const typeLabel = (STATEMENT_TYPES.find((t) => t.id === type) || STATEMENT_TYPES[0]).label;
    const showIncome = type === 'all' || type === 'income';
    const showExpense = type === 'all' || type === 'expense';
    // PDFs are printed on white, so always use the light version of the user's palette
    const light = buildColors(colors.paletteId, 'light');
    const c = {
        primary: light.primary,
        primaryDark: light.primaryDark,
        primaryLight: light.primaryLight,
        income: light.income,
        expense: light.expense,
        transfer: light.transfer,
    };
    const g = light.gradient;

    const summaryBoxes = [
        showIncome && { label: 'Money in', value: money(currencySymbol, totals.income), color: c.income },
        showExpense && { label: 'Money out', value: money(currencySymbol, totals.expense), color: c.expense },
        type === 'all' && { label: 'Net', value: `${totals.net < 0 ? '−' : ''}${money(currencySymbol, Math.abs(totals.net))}`, color: totals.net < 0 ? c.expense : c.primaryDark },
        (type === 'transfer' || (type === 'all' && totals.transfer > 0)) && { label: 'Transfers', value: money(currencySymbol, totals.transfer), color: c.transfer },
        { label: 'Transactions', value: String(rows.length), color: '#334155' },
    ].filter(Boolean);

    const rowHtml = rows.map((r, i) => {
        const color = r.kind === 'income' ? c.income : r.kind === 'expense' ? c.expense : c.transfer;
        const sign = r.kind === 'income' ? '+' : r.kind === 'expense' ? '−' : '';
        return `
        <tr class="${i % 2 ? 'alt' : ''}">
          <td class="nowrap">${esc(format(new Date(r.date), 'dd MMM yyyy'))}<div class="muted">${esc(format(new Date(r.date), 'HH:mm'))}</div></td>
          <td>${esc(r.details)}</td>
          <td><span class="pill" style="color:${color};background:${color}14;border-color:${color}33">${esc(r.category)}</span></td>
          <td>${esc(r.wallet)}</td>
          <td class="num" style="color:${color}">${sign}${esc(money(currencySymbol, r.amount))}</td>
        </tr>`;
    }).join('');

    const breakdownHtml = breakdown.length ? `
      <h2>Summary by category</h2>
      <table class="breakdown">
        <thead><tr><th>Category</th><th>Type</th><th class="num">Count</th><th class="num">Total</th><th class="num">Share</th></tr></thead>
        <tbody>
          ${breakdown.map((b) => {
              const base = b.kind === 'income' ? totals.income : totals.expense;
              const pct = base > 0 ? (b.total / base) * 100 : 0;
              const color = b.kind === 'income' ? c.income : c.expense;
              return `<tr>
                <td><span class="dot" style="background:${esc(b.color || color)}"></span>${esc(b.category)}</td>
                <td>${b.kind === 'income' ? 'Income' : 'Expense'}</td>
                <td class="num">${b.count}</td>
                <td class="num" style="color:${color}">${esc(money(currencySymbol, b.total))}</td>
                <td class="num"><div class="bar"><span style="width:${pct.toFixed(1)}%;background:${color}"></span></div>${pct.toFixed(0)}%</td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>` : '';

    return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(statementFileName(start, end).replace('.pdf', ''))}</title>
<style>
  /* Zero page margins stop browsers printing the page URL, title and date in the margins.
     The white space is added back by the .page-table header/footer rows, which repeat on every page. */
  @page { size: A4; margin: 0; }
  html, body { margin: 0; padding: 0; }
  .page-table { width: 100%; border-collapse: collapse; }
  .page-table > thead > tr > td, .page-table > tfoot > tr > td { height: 14mm; padding: 0; border: 0; background: none; }
  .page-table > tbody > tr { page-break-inside: auto; break-inside: auto; }
  .page-table > tbody > tr > td { padding: 0 12mm; border: 0; background: none; vertical-align: top; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
  .header { background: linear-gradient(135deg, ${g[0]}, ${g[1]} 55%, ${g[2] || g[1]}); color: #fff; border-radius: 14px; padding: 18px 20px; display: flex; justify-content: space-between; align-items: flex-start; }
  .brand { font-size: 22px; font-weight: 800; letter-spacing: .3px; }
  .brand small { display: block; font-size: 11px; font-weight: 500; opacity: .85; letter-spacing: 0; margin-top: 2px; }
  .doc-title { text-align: right; font-size: 15px; font-weight: 700; }
  .doc-title small { display: block; font-size: 10px; font-weight: 500; opacity: .85; margin-top: 3px; }
  .meta { display: flex; gap: 12px; margin: 14px 0 12px; }
  .meta .box { flex: 1; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; }
  .label { color: #64748b; font-size: 9px; text-transform: uppercase; letter-spacing: .6px; font-weight: 700; margin-bottom: 3px; }
  .value { font-size: 12px; font-weight: 600; }
  .summary { display: flex; gap: 10px; margin-bottom: 16px; }
  .summary .box { flex: 1; border-radius: 10px; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; }
  .summary .value { font-size: 15px; font-weight: 800; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .8px; color: #475569; margin: 18px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th { text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: .6px; color: #64748b; padding: 7px 8px; border-bottom: 1.5px solid ${c.primary}; background: ${c.primaryLight}55; }
  td { padding: 7px 8px; border-bottom: 1px solid #eef2f6; vertical-align: top; }
  tr.alt td { background: #fafbfc; }
  .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; font-weight: 700; }
  .nowrap { white-space: nowrap; }
  .muted { color: #94a3b8; font-size: 9px; margin-top: 1px; }
  .pill { display: inline-block; padding: 2px 7px; border-radius: 999px; border: 1px solid; font-size: 9.5px; font-weight: 600; white-space: nowrap; }
  .dot { display: inline-block; width: 8px; height: 8px; border-radius: 4px; margin-right: 6px; vertical-align: middle; }
  .bar { display: inline-block; width: 60px; height: 5px; background: #eef2f6; border-radius: 3px; margin-right: 6px; vertical-align: middle; overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 3px; }
  .breakdown td { font-weight: 500; }
  tfoot td { font-weight: 800; border-top: 1.5px solid #cbd5e1; border-bottom: none; padding-top: 9px; }
  .empty { text-align: center; padding: 30px; color: #64748b; border: 1px dashed #cbd5e1; border-radius: 10px; }
  .charts { page-break-inside: avoid; break-inside: avoid; }
  .chart-row { display: flex; gap: 12px; margin-bottom: 12px; }
  .chart-card { flex: 1; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; page-break-inside: avoid; break-inside: avoid; }
  .chart-card.full { width: 100%; }
  .chart-title { font-size: 11px; font-weight: 700; color: #334155; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
  .chart-legend { font-weight: 500; color: #64748b; }
  .legend-inline { margin-left: 12px; white-space: nowrap; }
  .pie-wrap { display: flex; align-items: center; gap: 14px; }
  .pie-wrap svg { flex-shrink: 0; }
  .legend { flex: 1; min-width: 0; }
  .legend-row { display: flex; align-items: center; padding: 3px 0; border-bottom: 1px solid #f1f5f9; font-size: 10px; }
  .legend-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .legend-val { font-weight: 700; color: #334155; margin-left: 6px; }
  .footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 9px; display: flex; justify-content: space-between; }
</style></head>
<body>
<table class="page-table"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
  <div class="header">
    <div class="brand">SpendWise<small>Personal finance statement</small></div>
    <div class="doc-title">Account Statement<small>${esc(format(start, 'dd MMM yyyy'))} – ${esc(format(end, 'dd MMM yyyy'))}</small></div>
  </div>

  <div class="meta">
    <div class="box"><div class="label">Account holder</div><div class="value">${esc(user.name)}</div><div class="muted">${esc(user.email)}</div></div>
    <div class="box"><div class="label">Statement period</div><div class="value">${esc(format(start, 'dd MMM yyyy'))} – ${esc(format(end, 'dd MMM yyyy'))}</div><div class="muted">Generated ${esc(format(new Date(), 'dd MMM yyyy, HH:mm'))}</div></div>
    <div class="box"><div class="label">Filters</div><div class="value">${esc(typeLabel)}</div><div class="muted">${categories.length ? esc(categories.join(', ')) : 'All categories'}</div></div>
  </div>

  <div class="summary">
    ${summaryBoxes.map((b) => `<div class="box"><div class="label">${esc(b.label)}</div><div class="value" style="color:${b.color}">${esc(b.value)}</div></div>`).join('')}
  </div>

  <h2>Transactions</h2>
  ${rows.length ? `
  <table>
    <thead><tr><th style="width:15%">Date</th><th>Details</th><th style="width:16%">Category</th><th style="width:18%">Wallet</th><th class="num" style="width:15%">Amount</th></tr></thead>
    <tbody>${rowHtml}</tbody>
    ${type === 'all' ? '' : `<tfoot><tr><td colspan="4">Total</td><td class="num">${esc(money(currencySymbol, type === 'income' ? totals.income : type === 'expense' ? totals.expense : totals.transfer))}</td></tr></tfoot>`}
  </table>` : '<div class="empty">No transactions match the selected filters.</div>'}

  ${breakdownHtml}

  ${buildLoansHtml(data.loanEvents || [], currencySymbol, c)}

  ${buildChartsHtml({ rows, breakdown, totals, start, end, type, currencySymbol, c })}

  <div class="footer">
    <span>Generated by SpendWise · Amounts in ${esc(currencySymbol)}</span>
    <span>This statement is for personal record keeping.</span>
  </div>
</td></tr></tbody></table>
</body></html>`;
}
