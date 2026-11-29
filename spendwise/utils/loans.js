// Loans / debts data layer.
// Lending money out or borrowing it moves wallet balances (handled by database triggers),
// but is never counted as income or expense.
import { supabase } from '../lib/supabase';

export const LOAN_DIRECTIONS = {
    lent: {
        label: 'I lent',
        hint: 'They owe me',
        short: 'Lent',
        personLabel: 'Who did you lend to?',
        owe: 'owes you',
        explain: 'You gave money to someone and they will pay you back.',
        example: 'Example: you gave a friend €1000 and they return it next month.',
    },
    borrowed: {
        label: 'I borrowed',
        hint: 'I owe them',
        short: 'Borrowed',
        personLabel: 'Who did you borrow from?',
        owe: 'you owe',
        explain: 'Someone gave you money and you will pay them back.',
        example: 'Example: your brother gave you €500 and you return it later.',
    },
};

const toNumber = (v) => Number(v) || 0;

/** Adds paid / remaining / status fields to a loan row with its payments. */
export function decorateLoan(loan, payments = []) {
    const sorted = [...payments].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const paid = sorted.reduce((s, p) => s + toNumber(p.amount), 0);
    const amount = toNumber(loan.amount);
    const remaining = Math.max(0, Math.round((amount - paid) * 100) / 100);
    const settled = remaining <= 0;
    let overdue = false;
    if (!settled && loan.due_date) {
        const due = new Date(`${loan.due_date}T23:59:59`);
        overdue = due < new Date();
    }
    return {
        ...loan,
        amount,
        payments: sorted,
        paid,
        remaining,
        progress: amount > 0 ? Math.min(1, paid / amount) : 0,
        settled,
        overdue,
        lastActivity: sorted[0]?.created_at || loan.created_at,
    };
}

async function currentUserId() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Please sign in again.');
    return user.id;
}

/** All loans of the signed-in user with their payments. */
export async function fetchLoans() {
    const userId = await currentUserId();
    const [loansRes, paymentsRes] = await Promise.all([
        supabase.from('loans').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('loan_payments').select('*').eq('user_id', userId),
    ]);
    if (loansRes.error) throw loansRes.error;
    if (paymentsRes.error) throw paymentsRes.error;
    const byLoan = {};
    (paymentsRes.data || []).forEach((p) => {
        (byLoan[p.loan_id] = byLoan[p.loan_id] || []).push(p);
    });
    return (loansRes.data || []).map((l) => decorateLoan(l, byLoan[l.id]));
}

export async function fetchLoan(id) {
    const [loanRes, paymentsRes] = await Promise.all([
        supabase.from('loans').select('*').eq('id', id).single(),
        supabase.from('loan_payments').select('*').eq('loan_id', id),
    ]);
    if (loanRes.error) throw loanRes.error;
    if (paymentsRes.error) throw paymentsRes.error;
    return decorateLoan(loanRes.data, paymentsRes.data || []);
}

/** Totals of what is still outstanding. */
export function summarizeLoans(loans) {
    const open = loans.filter((l) => !l.settled);
    return {
        owedToYou: open.filter((l) => l.direction === 'lent').reduce((s, l) => s + l.remaining, 0),
        youOwe: open.filter((l) => l.direction === 'borrowed').reduce((s, l) => s + l.remaining, 0),
        openCount: open.length,
        overdueCount: open.filter((l) => l.overdue).length,
    };
}

export async function createLoan({ direction, person, amount, walletId, description, dueDate, date }) {
    const userId = await currentUserId();
    const { data, error } = await supabase
        .from('loans')
        .insert([{
            user_id: userId,
            direction,
            person: person.trim(),
            amount,
            wallet_id: walletId,
            description: description || null,
            due_date: dueDate || null,
            created_at: (date || new Date()).toISOString(),
        }])
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function updateLoan(id, { person, amount, walletId, description, dueDate, date }) {
    const { error } = await supabase
        .from('loans')
        .update({
            person: person.trim(),
            amount,
            wallet_id: walletId,
            description: description || null,
            due_date: dueDate || null,
            created_at: (date || new Date()).toISOString(),
        })
        .eq('id', id);
    if (error) throw error;
}

export async function deleteLoan(id) {
    const { error } = await supabase.from('loans').delete().eq('id', id);
    if (error) throw error;
}

export async function addLoanPayment({ loanId, amount, walletId, note, date }) {
    const userId = await currentUserId();
    const { error } = await supabase.from('loan_payments').insert([{
        user_id: userId,
        loan_id: loanId,
        amount,
        wallet_id: walletId,
        note: note || null,
        created_at: (date || new Date()).toISOString(),
    }]);
    if (error) throw error;
}

export async function deleteLoanPayment(id) {
    const { error } = await supabase.from('loan_payments').delete().eq('id', id);
    if (error) throw error;
}

/** Distinct names the user has used before (for quick suggestions). */
export const previousPeople = (loans) =>
    [...new Set(loans.map((l) => l.person.trim()).filter(Boolean))].slice(0, 8);

/** Turns database errors into friendly messages. */
export const loanErrorMessage = (e) => {
    const msg = e?.message || String(e);
    if (msg.includes('more than the outstanding')) return 'That is more than what is still outstanding on this loan.';
    if (msg.includes('cannot be less than the amount already repaid')) return 'The amount can’t be lower than what has already been repaid.';
    if (msg.includes('relation') && msg.includes('loans')) return 'Loans aren’t set up in the database yet.';
    return msg;
};
