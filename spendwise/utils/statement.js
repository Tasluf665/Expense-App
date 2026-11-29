// Data + HTML for bank-style PDF statements.
import { format } from 'date-fns';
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

    const [exp, inc, trf, wal, cat] = await Promise.all([
        wantExpense ? range(supabase.from('expenses').select('*')) : none,
        wantIncome ? range(supabase.from('income').select('*')) : none,
        wantTransfer ? range(supabase.from('transfers').select('*')) : none,
        supabase.from('wallets').select('id, name').eq('user_id', user.id),
        supabase.from('categories').select('name, color, type').eq('user_id', user.id),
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

    return {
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

export const statementFileName = (start, end) =>
    `SpendWise-Statement-${format(start, 'yyyy-MM-dd')}_to_${format(end, 'yyyy-MM-dd')}.pdf`;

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
  @page { size: A4; margin: 14mm 12mm 16mm 12mm; }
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
  .footer { margin-top: 22px; padding-top: 10px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 9px; display: flex; justify-content: space-between; }
</style></head>
<body>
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

  <div class="footer">
    <span>Generated by SpendWise · Amounts in ${esc(currencySymbol)}</span>
    <span>This statement is for personal record keeping.</span>
  </div>
</body></html>`;
}
