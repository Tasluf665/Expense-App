import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { FadeInView, ScalePressable, GrowBar, CountUpText, stagger } from '../../components/Motion';
import CommonButton from '../../components/CommonButton';
import { fetchLoans, summarizeLoans, loanErrorMessage, LOAN_DIRECTIONS } from '../../utils/loans';

export default function LoansScreen() {
    const router = useRouter();
    const { colors } = useAppTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);
    const currencySymbol = useSelector((state) => state.currency.symbol);

    const [loans, setLoans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [tab, setTab] = useState('lent'); // 'lent' | 'borrowed'
    const [showSettled, setShowSettled] = useState(false);

    const load = useCallback(async (isRefresh = false) => {
        try {
            isRefresh ? setRefreshing(true) : null;
            const data = await fetchLoans();
            setLoans(data);
            setError(null);
        } catch (e) {
            console.error('Loans load error:', e);
            setError(loanErrorMessage(e));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const summary = useMemo(() => summarizeLoans(loans), [loans]);
    const list = useMemo(
        () => loans
            .filter((l) => l.direction === tab && l.settled === showSettled)
            .sort((a, b) => {
                if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
                return new Date(b.lastActivity) - new Date(a.lastActivity);
            }),
        [loans, tab, showSettled]
    );
    const settledCount = loans.filter((l) => l.direction === tab && l.settled).length;

    const fmt = (n) => `${currencySymbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const accent = tab === 'lent' ? colors.income : colors.expense;

    const renderLoan = (loan, index) => {
        const color = loan.direction === 'lent' ? colors.income : colors.expense;
        return (
            <FadeInView key={loan.id} delay={stagger(index)}>
                <ScalePressable
                    scaleTo={0.98}
                    onPress={() => router.push({ pathname: '/(Common)/LoanDetailScreen', params: { id: loan.id } })}
                    style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: loan.overdue ? colors.expense : colors.border }]}
                >
                    <View style={styles.cardTop}>
                        <View style={[styles.avatar, { backgroundColor: colors.primaryLight }]}>
                            <Text style={[styles.avatarText, { color: colors.primary }]}>{loan.person.charAt(0).toUpperCase()}</Text>
                        </View>
                        <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={[styles.person, { color: colors.textPrimary }]} numberOfLines={1}>{loan.person}</Text>
                            <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                                {loan.description || format(new Date(loan.created_at), 'dd MMM yyyy')}
                            </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[styles.remaining, { color: loan.settled ? colors.textSecondary : color }]} numberOfLines={1}>
                                {loan.settled ? fmt(loan.amount) : fmt(loan.remaining)}
                            </Text>
                            <Text style={[styles.remainingLabel, { color: colors.textMuted }]}>
                                {loan.settled ? 'settled' : 'left'}
                            </Text>
                        </View>
                    </View>

                    <View style={[styles.progressBg, { backgroundColor: colors.inputBackground }]}>
                        <GrowBar percent={loan.progress * 100} color={loan.settled ? colors.textMuted : color} style={styles.progressFill} delay={stagger(index)} />
                    </View>

                    <View style={styles.cardBottom}>
                        <Text style={[styles.meta, { color: colors.textSecondary }]}>
                            {fmt(loan.paid)} of {fmt(loan.amount)} {loan.direction === 'lent' ? 'returned' : 'repaid'}
                        </Text>
                        {loan.settled ? (
                            <View style={[styles.badge, { backgroundColor: colors.incomeLight }]}>
                                <FontAwesome name="check" size={10} color={colors.income} />
                                <Text style={[styles.badgeText, { color: colors.income }]}>Settled</Text>
                            </View>
                        ) : loan.due_date ? (
                            <View style={[styles.badge, { backgroundColor: loan.overdue ? colors.expenseLight : colors.inputBackground }]}>
                                <FontAwesome name="clock-o" size={10} color={loan.overdue ? colors.expense : colors.textSecondary} />
                                <Text style={[styles.badgeText, { color: loan.overdue ? colors.expense : colors.textSecondary }]}>
                                    {loan.overdue ? 'Overdue · ' : 'Due '}{format(new Date(`${loan.due_date}T00:00:00`), 'dd MMM')}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                </ScalePressable>
            </FadeInView>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    <FontAwesome name="arrow-left" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Loans</Text>
                <TouchableOpacity
                    onPress={() => router.push({ pathname: '/(Common)/LoanFormScreen', params: { direction: tab } })}
                    style={[styles.backBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    accessibilityLabel="New loan"
                >
                    <FontAwesome name="plus" size={16} color={colors.onPrimary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.scroll}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.primary} colors={[colors.primary]} />}
            >
                {/* Summary */}
                <FadeInView>
                    <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
                        <View style={styles.heroBlob} />
                        <View style={styles.heroRow}>
                            <View style={styles.heroStat}>
                                <View style={styles.heroIcon}><FontAwesome name="arrow-up" size={12} color="#FFFFFF" /></View>
                                <Text style={styles.heroLabel}>Owed to you</Text>
                                <CountUpText value={summary.owedToYou} prefix={currencySymbol} style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit />
                            </View>
                            <View style={styles.heroDivider} />
                            <View style={styles.heroStat}>
                                <View style={styles.heroIcon}><FontAwesome name="arrow-down" size={12} color="#FFFFFF" /></View>
                                <Text style={styles.heroLabel}>You owe</Text>
                                <CountUpText value={summary.youOwe} prefix={currencySymbol} style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit />
                            </View>
                        </View>
                        <Text style={styles.heroNote}>
                            Loans change your wallet balances but never count as income or expense.
                        </Text>
                    </LinearGradient>
                </FadeInView>

                {/* Tabs */}
                <View style={[styles.segment, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    {['lent', 'borrowed'].map((id) => {
                        const active = tab === id;
                        const tColor = id === 'lent' ? colors.income : colors.expense;
                        return (
                            <TouchableOpacity key={id} style={[styles.segmentBtn, active && { backgroundColor: tColor }]} onPress={() => setTab(id)} activeOpacity={0.8}>
                                <Text style={[styles.segmentText, { color: active ? colors.onPrimary : colors.textPrimary }]}>{LOAN_DIRECTIONS[id].label}</Text>
                                <Text style={[styles.segmentHint, { color: active ? 'rgba(255,255,255,0.85)' : colors.textSecondary }]}>{LOAN_DIRECTIONS[id].hint}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
                <View style={[styles.tabNote, { backgroundColor: colors.inputBackground }]}>
                    <FontAwesome name="info-circle" size={13} color={colors.primary} style={{ marginTop: 2 }} />
                    <Text style={[styles.tabNoteText, { color: colors.textSecondary }]}>
                        {tab === 'lent'
                            ? 'Money you gave to others. They will pay you back.'
                            : 'Money others gave you. You will pay them back.'}
                    </Text>
                </View>

                {loading ? (
                    <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
                ) : error ? (
                    <View style={[styles.empty, { borderColor: colors.border }]}>
                        <FontAwesome name="exclamation-circle" size={26} color={colors.expense} />
                        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>Couldn’t load loans</Text>
                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{error}</Text>
                    </View>
                ) : list.length === 0 ? (
                    <FadeInView style={[styles.empty, { borderColor: colors.border, backgroundColor: colors.cardBackground }]}>
                        <View style={[styles.emptyIcon, { backgroundColor: withAlphaSafe(accent) }]}>
                            <FontAwesome name="handshake-o" size={24} color={accent} />
                        </View>
                        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                            {showSettled ? 'No settled loans yet' : tab === 'lent' ? 'Nobody owes you money' : 'You don’t owe anyone'}
                        </Text>
                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                            {showSettled ? 'Loans move here once they’re fully repaid.' : tab === 'lent'
                                ? 'Record money you give to friends or family, and track when they pay it back.'
                                : 'Record money you borrow so you remember to pay it back.'}
                        </Text>
                        {!showSettled && (
                            <CommonButton
                                title={tab === 'lent' ? 'Record money I lent' : 'Record money I borrowed'}
                                onPress={() => router.push({ pathname: '/(Common)/LoanFormScreen', params: { direction: tab } })}
                                style={{ marginTop: 16, alignSelf: 'stretch' }}
                            />
                        )}
                    </FadeInView>
                ) : (
                    list.map(renderLoan)
                )}

                {!loading && !error && (settledCount > 0 || showSettled) && (
                    <TouchableOpacity onPress={() => setShowSettled(!showSettled)} style={styles.toggleSettled}>
                        <Text style={[styles.toggleSettledText, { color: colors.primary }]}>
                            {showSettled ? 'Show active loans' : `Show settled (${settledCount})`}
                        </Text>
                    </TouchableOpacity>
                )}
            </ScrollView>
        </View>
    );
}

const withAlphaSafe = (hex) => (hex && hex.length >= 7 ? `${hex.slice(0, 7)}22` : hex);

const makeStyles = (c) => StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        ...contentContainer,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: headerTop(12),
        paddingBottom: 12,
    },
    backBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: ms(18), fontWeight: '700' },
    scroll: { ...contentContainer, paddingHorizontal: 20, paddingBottom: 48 },
    hero: { borderRadius: 26, padding: 18, overflow: 'hidden', marginBottom: 16 },
    heroBlob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, top: -90, right: -60, backgroundColor: 'rgba(255,255,255,0.1)' },
    heroRow: { flexDirection: 'row', alignItems: 'stretch' },
    heroStat: { flex: 1, minWidth: 0 },
    heroIcon: { width: 26, height: 26, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
    heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: ms(13), marginBottom: 2 },
    heroValue: { color: '#FFFFFF', fontSize: ms(24), fontWeight: '800' },
    heroDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: 16 },
    heroNote: { color: 'rgba(255,255,255,0.75)', fontSize: ms(12), marginTop: 14, lineHeight: 17 },
    segment: { flexDirection: 'row', padding: 5, borderRadius: 18, borderWidth: 1, marginBottom: 10 },
    segmentBtn: { flex: 1, paddingVertical: 8, borderRadius: 14, alignItems: 'center' },
    segmentText: { fontSize: ms(14), fontWeight: '700' },
    segmentHint: { fontSize: ms(11), fontWeight: '600', marginTop: 1 },
    tabNote: { flexDirection: 'row', gap: 8, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14 },
    tabNoteText: { flex: 1, fontSize: ms(13), lineHeight: 18 },
    card: { borderRadius: 20, borderWidth: 1, padding: 14, marginBottom: 10 },
    cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    avatar: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    avatarText: { fontSize: 18, fontWeight: '800' },
    person: { fontSize: ms(16), fontWeight: '700', marginBottom: 2 },
    sub: { fontSize: ms(13) },
    remaining: { fontSize: ms(16), fontWeight: '800' },
    remainingLabel: { fontSize: 11, marginTop: 1 },
    progressBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 4 },
    cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
    meta: { fontSize: ms(12), flex: 1, marginRight: 8 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
    badgeText: { fontSize: 11, fontWeight: '700' },
    empty: { alignItems: 'center', padding: 24, borderRadius: 22, borderWidth: 1, borderStyle: 'dashed' },
    emptyIcon: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    emptyTitle: { fontSize: ms(16), fontWeight: '700', marginBottom: 6, textAlign: 'center' },
    emptyText: { fontSize: ms(13), textAlign: 'center', lineHeight: 19 },
    toggleSettled: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 20 },
    toggleSettledText: { fontSize: 14, fontWeight: '700' },
});
