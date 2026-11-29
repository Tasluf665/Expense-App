import React, { useEffect, useMemo, useState } from 'react';
import {
    StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform, Switch, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { useSelector } from 'react-redux';
import { addDays, format } from 'date-fns';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { FadeInView, ScalePressable } from '../../components/Motion';
import CommonButton from '../../components/CommonButton';
import DatePickerField from '../../components/DatePickerField';
import WalletPicker from '../../components/WalletPicker';
import { showMessage } from '../../utils/dialogs';
import { supabase } from '../../lib/supabase';
import {
    LOAN_DIRECTIONS, createLoan, updateLoan, fetchLoan, fetchLoans, previousPeople, loanErrorMessage,
} from '../../utils/loans';

export default function LoanFormScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const isEdit = !!params.id;
    const { colors } = useAppTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);
    const currencySymbol = useSelector((state) => state.currency.symbol);

    const [direction, setDirection] = useState(params.direction === 'borrowed' ? 'borrowed' : 'lent');
    const [amount, setAmount] = useState('');
    const [person, setPerson] = useState('');
    const [wallet, setWallet] = useState(null);
    const [wallets, setWallets] = useState(null);
    const [date, setDate] = useState(new Date());
    const [hasDueDate, setHasDueDate] = useState(false);
    const [dueDate, setDueDate] = useState(addDays(new Date(), 30));
    const [description, setDescription] = useState('');
    const [people, setPeople] = useState([]);
    const [original, setOriginal] = useState(null);
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;
                const { data: w } = await supabase.from('wallets').select('*').eq('user_id', user.id).order('created_at');
                setWallets(w || []);
                const all = await fetchLoans().catch(() => []);
                setPeople(previousPeople(all));
                if (isEdit) {
                    const loan = await fetchLoan(params.id);
                    setOriginal(loan);
                    setDirection(loan.direction);
                    setAmount(String(loan.amount));
                    setPerson(loan.person);
                    setDescription(loan.description || '');
                    setDate(new Date(loan.created_at));
                    if (loan.due_date) {
                        setHasDueDate(true);
                        setDueDate(new Date(`${loan.due_date}T00:00:00`));
                    }
                    setWallet((w || []).find((x) => x.id === loan.wallet_id) || null);
                } else if (w && w.length === 1) {
                    setWallet(w[0]);
                }
            } catch (e) {
                showMessage('Error', loanErrorMessage(e));
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const info = LOAN_DIRECTIONS[direction];
    const gradient = direction === 'lent' ? colors.incomeGradient : colors.expenseGradient;

    const handleSave = async () => {
        const value = parseFloat(String(amount).replace(',', '.'));
        if (!value || value <= 0) return showMessage('Amount needed', 'Enter how much money it is.');
        if (!person.trim()) return showMessage('Name needed', direction === 'lent' ? 'Who did you lend the money to?' : 'Who did you borrow the money from?');
        if (!wallet) return showMessage('Wallet needed', direction === 'lent' ? 'Which wallet did the money come from?' : 'Which wallet did the money go into?');

        // Lending takes money out of the wallet, so check it has enough
        if (direction === 'lent') {
            let available = Number(wallet.amount) || 0;
            if (isEdit && original && original.wallet_id === wallet.id) available += original.amount;
            if (value > available) {
                return showMessage('Not enough money', `${wallet.name} only has ${currencySymbol}${available.toFixed(2)}.`);
            }
        }
        if (isEdit && original && value < original.paid) {
            return showMessage('Amount too low', `${currencySymbol}${original.paid.toFixed(2)} has already been repaid, so the loan can't be smaller than that.`);
        }

        setSaving(true);
        try {
            const payload = {
                direction,
                person,
                amount: value,
                walletId: wallet.id,
                description: description.trim(),
                dueDate: hasDueDate ? format(dueDate, 'yyyy-MM-dd') : null,
                date,
            };
            if (isEdit) {
                await updateLoan(params.id, payload);
                router.back();
            } else {
                const created = await createLoan(payload);
                router.replace({ pathname: '/(Common)/LoanDetailScreen', params: { id: created.id } });
            }
        } catch (e) {
            console.error('Save loan error:', e);
            showMessage('Could not save', loanErrorMessage(e));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <LinearGradient colors={gradient} style={styles.header}>
                    <View style={styles.headerTop}>
                        <TouchableOpacity onPress={() => router.back()}>
                            <FontAwesome name="arrow-left" size={22} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{isEdit ? 'Edit loan' : 'New loan'}</Text>
                        <View style={{ width: 22 }} />
                    </View>

                    {/* Direction */}
                    {!isEdit && (
                        <View style={styles.directionRow}>
                            {['lent', 'borrowed'].map((d) => {
                                const active = direction === d;
                                return (
                                    <TouchableOpacity
                                        key={d}
                                        onPress={() => setDirection(d)}
                                        style={[styles.directionBtn, active && styles.directionBtnActive]}
                                        activeOpacity={0.85}
                                    >
                                        <View style={styles.directionLabelRow}>
                                            <FontAwesome
                                                name={d === 'lent' ? 'arrow-up' : 'arrow-down'}
                                                size={12}
                                                color={active ? (d === 'lent' ? colors.income : colors.expense) : '#FFFFFF'}
                                            />
                                            <Text style={[styles.directionText, { color: active ? (d === 'lent' ? colors.income : colors.expense) : '#FFFFFF' }]}>
                                                {LOAN_DIRECTIONS[d].label}
                                            </Text>
                                        </View>
                                        <Text style={[styles.directionHint, { color: active ? colors.textSecondary : 'rgba(255,255,255,0.8)' }]}>
                                            {LOAN_DIRECTIONS[d].hint}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}

                    {/* Plain-language explanation of the chosen direction */}
                    <FadeInView key={direction} duration={250} from={6} style={styles.explainBox}>
                        <View style={styles.flowRow}>
                            <View style={styles.flowPill}><Text style={styles.flowText}>{direction === 'lent' ? 'You' : (person.trim() || 'Them')}</Text></View>
                            <FontAwesome name="long-arrow-right" size={16} color="#FFFFFF" style={{ marginHorizontal: 8 }} />
                            <View style={styles.flowPill}><Text style={styles.flowText}>{direction === 'lent' ? (person.trim() || 'Them') : 'You'}</Text></View>
                            <Text style={styles.flowMoney}>money now</Text>
                        </View>
                        <Text style={styles.explainText}>{info.explain}</Text>
                        <Text style={styles.exampleText}>{info.example}</Text>
                    </FadeInView>

                    <Text style={styles.amountLabel}>{direction === 'lent' ? 'How much did you lend?' : 'How much did you borrow?'}</Text>
                    <View style={styles.amountRow}>
                        <Text style={styles.currency}>{currencySymbol}</Text>
                        <TextInput
                            style={styles.amountInput}
                            value={amount}
                            onChangeText={setAmount}
                            placeholder="0"
                            placeholderTextColor="rgba(255,255,255,0.5)"
                            keyboardType="decimal-pad"
                            maxLength={12}
                        />
                    </View>
                </LinearGradient>

                <View style={styles.form}>
                    <FadeInView>
                        <Text style={[styles.label, { color: colors.textSecondary }]}>{info.personLabel}</Text>
                        <View style={[styles.inputRow, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                            <FontAwesome name="user" size={16} color={colors.primary} style={{ marginRight: 12 }} />
                            <TextInput
                                style={[styles.input, { color: colors.textPrimary }]}
                                value={person}
                                onChangeText={setPerson}
                                placeholder="Name"
                                placeholderTextColor={colors.textMuted}
                                autoCapitalize="words"
                            />
                        </View>
                        {people.length > 0 && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: -6, marginBottom: 14 }} contentContainerStyle={{ gap: 8 }}>
                                {people.map((p) => (
                                    <ScalePressable
                                        key={p}
                                        onPress={() => setPerson(p)}
                                        style={[styles.personChip, { backgroundColor: person === p ? colors.primary : colors.cardBackground, borderColor: person === p ? colors.primary : colors.border }]}
                                    >
                                        <Text style={{ color: person === p ? colors.onPrimary : colors.textPrimary, fontWeight: '600', fontSize: 13 }}>{p}</Text>
                                    </ScalePressable>
                                ))}
                            </ScrollView>
                        )}

                        <WalletPicker
                            label={direction === 'lent' ? 'Paid from wallet' : 'Received into wallet'}
                            value={wallet}
                            onChange={setWallet}
                            wallets={wallets || undefined}
                        />

                        <Text style={[styles.label, { color: colors.textSecondary }]}>Date</Text>
                        <DatePickerField value={date} onChange={setDate} />

                        <View style={[styles.switchRow, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                            <FontAwesome name="clock-o" size={16} color={colors.primary} style={{ marginRight: 12 }} />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.switchTitle, { color: colors.textPrimary }]}>Due date</Text>
                                <Text style={[styles.switchSub, { color: colors.textSecondary }]}>
                                    {direction === 'lent' ? 'When should it be paid back?' : 'When do you need to pay it back?'}
                                </Text>
                            </View>
                            <Switch
                                value={hasDueDate}
                                onValueChange={setHasDueDate}
                                trackColor={{ false: colors.border, true: colors.primary }}
                                thumbColor="#FFFFFF"
                                activeThumbColor="#FFFFFF"
                            />
                        </View>
                        {hasDueDate && (
                            <FadeInView duration={220} from={-6}>
                                <DatePickerField value={dueDate} onChange={setDueDate} />
                            </FadeInView>
                        )}

                        <Text style={[styles.label, { color: colors.textSecondary }]}>Note (optional)</Text>
                        <TextInput
                            style={[styles.note, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.textPrimary }]}
                            value={description}
                            onChangeText={setDescription}
                            placeholder="e.g. For the new laptop"
                            placeholderTextColor={colors.textMuted}
                            multiline
                        />

                        <View style={[styles.infoBox, { backgroundColor: colors.primaryLight }]}>
                            <FontAwesome name="info-circle" size={14} color={colors.primary} style={{ marginTop: 2 }} />
                            <Text style={[styles.infoText, { color: colors.textPrimary }]}>
                                {direction === 'lent'
                                    ? 'The money leaves your wallet now and comes back when you record repayments. It is not counted as an expense.'
                                    : 'The money is added to your wallet now and leaves it when you pay it back. It is not counted as income.'}
                            </Text>
                        </View>

                        <CommonButton
                            title={isEdit ? 'Save changes' : direction === 'lent' ? 'Save loan' : 'Save debt'}
                            onPress={handleSave}
                            loading={saving}
                            backgroundColor={direction === 'lent' ? colors.income : colors.expense}
                            textColor={colors.onPrimary}
                            style={{ marginTop: 8 }}
                        />
                    </FadeInView>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: { flex: 1, backgroundColor: c.cardBackground },
    header: { paddingHorizontal: 20, paddingTop: headerTop(10), paddingBottom: 60 },
    headerTop: { ...contentContainer, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    headerTitle: { fontSize: ms(19), fontWeight: '700', color: '#FFFFFF' },
    directionRow: { ...contentContainer, flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 16, padding: 4, marginBottom: 12 },
    directionBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 12 },
    directionBtnActive: { backgroundColor: '#FFFFFF' },
    directionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    directionText: { fontSize: ms(14), fontWeight: '700' },
    directionHint: { fontSize: ms(11), fontWeight: '600', marginTop: 2 },
    explainBox: { ...contentContainer, backgroundColor: 'rgba(0,0,0,0.12)', borderRadius: 16, padding: 12, marginBottom: 18 },
    flowRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 },
    flowPill: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, maxWidth: 140 },
    flowText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    flowMoney: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginLeft: 8 },
    explainText: { color: '#FFFFFF', fontSize: ms(13), fontWeight: '600', lineHeight: 18 },
    exampleText: { color: 'rgba(255,255,255,0.8)', fontSize: ms(12), marginTop: 3, lineHeight: 17 },
    amountLabel: { ...contentContainer, color: 'rgba(255,255,255,0.85)', fontSize: ms(15), marginBottom: 8 },
    amountRow: { ...contentContainer, flexDirection: 'row', alignItems: 'center' },
    currency: { fontSize: ms(40), fontWeight: '800', color: '#FFFFFF', marginRight: 8 },
    amountInput: { flex: 1, fontSize: ms(40), fontWeight: '800', color: '#FFFFFF', padding: 0, outlineStyle: 'none' },
    form: {
        ...contentContainer,
        marginTop: -32,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        backgroundColor: c.cardBackground,
        paddingHorizontal: 20,
        paddingTop: 26,
    },
    label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 2 },
    inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 54, marginBottom: 16 },
    input: { flex: 1, fontSize: 16, paddingVertical: 14, outlineStyle: 'none' },
    personChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
    switchRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 16 },
    switchTitle: { fontSize: 15, fontWeight: '600' },
    switchSub: { fontSize: 12, marginTop: 2 },
    note: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, minHeight: 80, textAlignVertical: 'top', marginBottom: 16, outlineStyle: 'none' },
    infoBox: { flexDirection: 'row', gap: 10, borderRadius: 14, padding: 12, marginBottom: 16 },
    infoText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
