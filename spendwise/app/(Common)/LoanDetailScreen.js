import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { FadeInView, ScalePressable, GrowBar, stagger } from '../../components/Motion';
import CommonButton from '../../components/CommonButton';
import BottomSheet from '../../components/BottomSheet';
import DatePickerField from '../../components/DatePickerField';
import WalletPicker from '../../components/WalletPicker';
import { confirmAction, showMessage } from '../../utils/dialogs';
import { supabase } from '../../lib/supabase';
import { fetchLoan, addLoanPayment, deleteLoanPayment, deleteLoan, loanErrorMessage } from '../../utils/loans';

export default function LoanDetailScreen() {
    const router = useRouter();
    const { id } = useLocalSearchParams();
    const { colors } = useAppTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);
    const currencySymbol = useSelector((state) => state.currency.symbol);

    const [loan, setLoan] = useState(null);
    const [wallets, setWallets] = useState([]);
    const [loading, setLoading] = useState(true);

    // Repayment sheet
    const [sheetOpen, setSheetOpen] = useState(false);
    const [payAmount, setPayAmount] = useState('');
    const [payWallet, setPayWallet] = useState(null);
    const [payDate, setPayDate] = useState(new Date());
    const [payNote, setPayNote] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            const [l, w] = await Promise.all([
                fetchLoan(id),
                user ? supabase.from('wallets').select('*').eq('user_id', user.id).order('created_at') : Promise.resolve({ data: [] }),
            ]);
            setLoan(l);
            setWallets(w.data || []);
        } catch (e) {
            console.error('Loan load error:', e);
            showMessage('Error', loanErrorMessage(e));
        } finally {
            setLoading(false);
        }
    }, [id]);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const fmt = (n) => `${currencySymbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    if (loading || !loan) {
        return (
            <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    const lent = loan.direction === 'lent';
    const accent = lent ? colors.income : colors.expense;
    const walletName = (wid) => wallets.find((w) => w.id === wid)?.name || 'Deleted wallet';

    const openRepayment = (full = false) => {
        setPayAmount(full ? String(loan.remaining) : '');
        setPayWallet(wallets.find((w) => w.id === loan.wallet_id) || wallets[0] || null);
        setPayDate(new Date());
        setPayNote('');
        setSheetOpen(true);
    };

    const saveRepayment = async () => {
        const value = parseFloat(String(payAmount).replace(',', '.'));
        if (!value || value <= 0) return showMessage('Amount needed', 'Enter how much was paid.');
        if (value > loan.remaining + 0.001) return showMessage('Too much', `Only ${fmt(loan.remaining)} is still outstanding.`);
        if (!payWallet) return showMessage('Wallet needed', 'Choose a wallet.');
        if (!lent && value > (Number(payWallet.amount) || 0)) {
            return showMessage('Not enough money', `${payWallet.name} only has ${fmt(payWallet.amount)}.`);
        }
        setSaving(true);
        try {
            await addLoanPayment({ loanId: loan.id, amount: value, walletId: payWallet.id, note: payNote.trim(), date: payDate });
            setSheetOpen(false);
            await load();
        } catch (e) {
            showMessage('Could not save', loanErrorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    const removePayment = (p) => {
        confirmAction({
            title: 'Delete repayment',
            message: `Remove the ${fmt(p.amount)} repayment from ${format(new Date(p.created_at), 'dd MMM yyyy')}? The wallet balance will be adjusted back.`,
            confirmText: 'Delete',
            destructive: true,
            onConfirm: async () => {
                try {
                    await deleteLoanPayment(p.id);
                    await load();
                } catch (e) {
                    showMessage('Error', loanErrorMessage(e));
                }
            },
        });
    };

    const removeLoan = () => {
        confirmAction({
            title: 'Delete loan',
            message: 'This deletes the loan and all its repayments, and puts the wallet balances back as if it never happened.',
            confirmText: 'Delete',
            destructive: true,
            onConfirm: async () => {
                try {
                    await deleteLoan(loan.id);
                    router.back();
                } catch (e) {
                    showMessage('Error', loanErrorMessage(e));
                }
            },
        });
    };

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                <LinearGradient colors={lent ? colors.incomeGradient : colors.expenseGradient} style={styles.header}>
                    <View style={styles.headerBlob} />
                    <View style={styles.headerTop}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
                            <FontAwesome name="arrow-left" size={18} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{lent ? 'Money lent' : 'Money borrowed'}</Text>
                        <TouchableOpacity
                            onPress={() => router.push({ pathname: '/(Common)/LoanFormScreen', params: { id: loan.id } })}
                            style={styles.headerBtn}
                            accessibilityLabel="Edit loan"
                        >
                            <FontAwesome name="pencil" size={16} color="#FFFFFF" />
                        </TouchableOpacity>
                    </View>

                    <FadeInView style={styles.heroBody}>
                        <View style={styles.avatar}>
                            <Text style={[styles.avatarText, { color: accent }]}>{loan.person.charAt(0).toUpperCase()}</Text>
                        </View>
                        <Text style={styles.person}>{loan.person}</Text>
                        <Text style={styles.heroSub}>{lent ? `${loan.person} owes you` : `You owe ${loan.person}`}</Text>
                        <Text style={styles.remaining} numberOfLines={1} adjustsFontSizeToFit>
                            {loan.settled ? 'Settled' : fmt(loan.remaining)}
                        </Text>

                        <View style={styles.progressBg}>
                            <GrowBar percent={loan.progress * 100} color="#FFFFFF" style={styles.progressFill} />
                        </View>
                        <View style={styles.progressLabels}>
                            <Text style={styles.progressText}>{fmt(loan.paid)} {lent ? 'returned' : 'repaid'}</Text>
                            <Text style={styles.progressText}>of {fmt(loan.amount)}</Text>
                        </View>
                    </FadeInView>
                </LinearGradient>

                <View style={styles.body}>
                    {/* Actions */}
                    {!loan.settled ? (
                        <FadeInView delay={80} style={styles.actions}>
                            <CommonButton
                                title={lent ? 'Record money back' : 'Record repayment'}
                                onPress={() => openRepayment(false)}
                                style={{ flex: 1 }}
                            />
                            <CommonButton
                                title="Settle all"
                                variant="secondary"
                                onPress={() => openRepayment(true)}
                                style={{ flex: 0.7 }}
                            />
                        </FadeInView>
                    ) : (
                        <FadeInView delay={80} style={[styles.settledBox, { backgroundColor: colors.incomeLight }]}>
                            <FontAwesome name="check-circle" size={20} color={colors.income} />
                            <Text style={[styles.settledText, { color: colors.textPrimary }]}>
                                Fully {lent ? 'paid back' : 'repaid'}. Nothing left to track.
                            </Text>
                        </FadeInView>
                    )}

                    {/* Details */}
                    <FadeInView delay={140} style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        {[
                            ['calendar', 'Date', format(new Date(loan.created_at), 'dd MMM yyyy')],
                            ['credit-card', lent ? 'Paid from' : 'Received into', walletName(loan.wallet_id)],
                            loan.due_date && ['clock-o', 'Due', `${format(new Date(`${loan.due_date}T00:00:00`), 'dd MMM yyyy')}${loan.overdue ? '  ·  overdue' : ''}`],
                            loan.description && ['sticky-note-o', 'Note', loan.description],
                        ].filter(Boolean).map(([icon, label, value], i, arr) => (
                            <View key={label} style={[styles.detailRow, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
                                <FontAwesome name={icon} size={14} color={colors.primary} style={{ width: 22 }} />
                                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{label}</Text>
                                <Text
                                    style={[styles.detailValue, { color: label === 'Due' && loan.overdue ? colors.expense : colors.textPrimary }]}
                                    numberOfLines={2}
                                >
                                    {value}
                                </Text>
                            </View>
                        ))}
                    </FadeInView>

                    {/* History */}
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>REPAYMENTS</Text>
                    {loan.payments.length === 0 ? (
                        <View style={[styles.empty, { borderColor: colors.border }]}>
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No repayments yet.</Text>
                        </View>
                    ) : (
                        loan.payments.map((p, i) => (
                            <FadeInView key={p.id} delay={stagger(i)}>
                                <ScalePressable
                                    scaleTo={0.98}
                                    onPress={() => removePayment(p)}
                                    style={[styles.paymentRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                                >
                                    <View style={[styles.paymentIcon, { backgroundColor: lent ? colors.incomeLight : colors.expenseLight }]}>
                                        <FontAwesome name={lent ? 'arrow-down' : 'arrow-up'} size={14} color={accent} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.paymentTitle, { color: colors.textPrimary }]}>
                                            {p.note || (lent ? 'Money back' : 'Repayment')}
                                        </Text>
                                        <Text style={[styles.paymentSub, { color: colors.textSecondary }]}>
                                            {format(new Date(p.created_at), 'dd MMM yyyy')} · {walletName(p.wallet_id)}
                                        </Text>
                                    </View>
                                    <Text style={[styles.paymentAmount, { color: accent }]}>{lent ? '+' : '−'}{fmt(p.amount)}</Text>
                                </ScalePressable>
                            </FadeInView>
                        ))
                    )}
                    {loan.payments.length > 0 && (
                        <Text style={[styles.hint, { color: colors.textMuted }]}>Tap a repayment to delete it.</Text>
                    )}

                    <TouchableOpacity onPress={removeLoan} style={styles.deleteBtn}>
                        <FontAwesome name="trash-o" size={15} color={colors.expense} />
                        <Text style={[styles.deleteText, { color: colors.expense }]}>Delete this loan</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            {/* Repayment sheet */}
            <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)}>
                <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                    {lent ? `Money back from ${loan.person}` : `Pay back ${loan.person}`}
                </Text>
                <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>{fmt(loan.remaining)} still outstanding</Text>

                <View style={[styles.amountBox, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                    <Text style={[styles.amountCurrency, { color: colors.textSecondary }]}>{currencySymbol}</Text>
                    <TextInput
                        style={[styles.amountInput, { color: colors.textPrimary }]}
                        value={payAmount}
                        onChangeText={setPayAmount}
                        placeholder="0.00"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="decimal-pad"
                        autoFocus={false}
                    />
                    <TouchableOpacity onPress={() => setPayAmount(String(loan.remaining))} style={[styles.maxBtn, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.maxText, { color: colors.primary }]}>All</Text>
                    </TouchableOpacity>
                </View>

                <WalletPicker label={lent ? 'Received into' : 'Paid from'} value={payWallet} onChange={setPayWallet} wallets={wallets} />
                <DatePickerField value={payDate} onChange={setPayDate} />
                <TextInput
                    style={[styles.noteInput, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.textPrimary }]}
                    value={payNote}
                    onChangeText={setPayNote}
                    placeholder="Note (optional)"
                    placeholderTextColor={colors.textMuted}
                />
                <CommonButton title="Save repayment" onPress={saveRepayment} loading={saving} backgroundColor={accent} textColor={colors.onPrimary} />
            </BottomSheet>
        </View>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: { paddingHorizontal: 20, paddingTop: headerTop(8), paddingBottom: 56, overflow: 'hidden' },
    headerBlob: { position: 'absolute', width: 260, height: 260, borderRadius: 130, top: -110, right: -80, backgroundColor: 'rgba(255,255,255,0.1)' },
    headerTop: { ...contentContainer, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    headerBtn: { width: 40, height: 40, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    headerTitle: { color: '#FFFFFF', fontSize: ms(17), fontWeight: '700' },
    heroBody: { ...contentContainer, alignItems: 'center' },
    avatar: { width: 64, height: 64, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    avatarText: { fontSize: 26, fontWeight: '800' },
    person: { color: '#FFFFFF', fontSize: ms(20), fontWeight: '800' },
    heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: ms(13), marginTop: 2 },
    remaining: { color: '#FFFFFF', fontSize: ms(36), fontWeight: '800', marginTop: 8, marginBottom: 14 },
    progressBg: { alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 4 },
    progressLabels: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    progressText: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600' },
    body: { ...contentContainer, marginTop: -28, paddingHorizontal: 20 },
    actions: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    settledBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, marginBottom: 14 },
    settledText: { flex: 1, fontSize: 14, fontWeight: '600' },
    card: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, marginBottom: 6 },
    detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
    detailLabel: { fontSize: 14, width: 96 },
    detailValue: { flex: 1, fontSize: 14, fontWeight: '600', textAlign: 'right' },
    sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 20, marginBottom: 10, marginLeft: 4 },
    empty: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 18, padding: 18, alignItems: 'center' },
    emptyText: { fontSize: 14 },
    paymentRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 18, borderWidth: 1, marginBottom: 8 },
    paymentIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    paymentTitle: { fontSize: 15, fontWeight: '600' },
    paymentSub: { fontSize: 12, marginTop: 2 },
    paymentAmount: { fontSize: 15, fontWeight: '800' },
    hint: { fontSize: 12, textAlign: 'center', marginTop: 4 },
    deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 18, marginTop: 10 },
    deleteText: { fontSize: 14, fontWeight: '700' },
    sheetTitle: { fontSize: ms(18), fontWeight: '700', textAlign: 'center' },
    sheetSub: { fontSize: 13, textAlign: 'center', marginTop: 2, marginBottom: 16 },
    amountBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, marginBottom: 16, minHeight: 60 },
    amountCurrency: { fontSize: 22, fontWeight: '700', marginRight: 6 },
    amountInput: { flex: 1, fontSize: 24, fontWeight: '800', paddingVertical: 12, outlineStyle: 'none' },
    maxBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
    maxText: { fontSize: 13, fontWeight: '700' },
    noteInput: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, marginBottom: 16, outlineStyle: 'none' },
});
