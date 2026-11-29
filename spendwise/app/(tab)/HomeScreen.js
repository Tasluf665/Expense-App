import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Image,
    Dimensions,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Svg, { Path } from 'react-native-svg';
import Colors from '../../constant/Colors';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer, isSmallDevice } from '../../utils/responsive';
import { withAlpha } from '../../constant/Palettes';
import { FadeInView, ScalePressable, CountUpText, stagger } from '../../components/Motion';
import { confirmAction, showMessage } from '../../utils/dialogs';
import { fetchLoans, summarizeLoans } from '../../utils/loans';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval } from 'date-fns';
import TransactionActionModal from '../../components/TransactionActionModal';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
    const [selectedPeriod, setSelectedPeriod] = useState('Today');
    const [balance, setBalance] = useState(0);
    const [totalIncome, setTotalIncome] = useState(0);
    const [totalExpenses, setTotalExpenses] = useState(0);
    const [recentTransactions, setRecentTransactions] = useState([]);
    const [rawTransactions, setRawTransactions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loanSummary, setLoanSummary] = useState(null);
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const { colors } = useAppTheme();
    const username = useSelector((state) => state.auth.user?.username);
    const [loading, setLoading] = useState(true);
    const hasLoaded = React.useRef(false);

    // Modal State
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedTransaction, setSelectedTransaction] = useState(null);

    // Fetch Data (Memoized)
    const fetchData = useCallback(async () => {
        try {
            if (!hasLoaded.current) setLoading(true);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: expenses, error: expenseError } = await supabase
                .from('expenses')
                .select('*')
                .eq('user_id', user.id);

            const { data: income, error: incomeError } = await supabase
                .from('income')
                .select('*')
                .eq('user_id', user.id);

            const { data: wallets, error: walletError } = await supabase
                .from('wallets')
                .select('amount')
                .eq('user_id', user.id);

            const { data: transfers, error: transferError } = await supabase
                .from('transfers')
                .select('*')
                .eq('user_id', user.id);

            const { data: fetchedCategories, error: categoryError } = await supabase
                .from('categories')
                .select('*')
                .or(`user_id.eq.${user.id},user_id.is.null`);

            if (expenseError || incomeError || walletError || transferError || categoryError) {
                console.error('Error fetching data:', expenseError || incomeError || walletError || transferError || categoryError);
                return;
            }

            if (fetchedCategories) {
                setCategories(fetchedCategories);
            }

            // Calculate Global Balance (From Wallets)
            const totalWalletBalance = (wallets || []).reduce((sum, item) => sum + Number(item.amount), 0);
            setBalance(totalWalletBalance);

            // Combine and sort all transactions
            const combined = [
                ...expenses.map(e => ({ ...e, type: 'expense' })),
                ...income.map(i => ({ ...i, type: 'income' })),
                ...(transfers || []).map(t => ({ ...t, type: 'transfer', category: 'Transfer' }))
            ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            setRawTransactions(combined);

            // Loans summary card (ignored if the loans tables aren't available)
            fetchLoans()
                .then((loans) => setLoanSummary(summarizeLoans(loans)))
                .catch(() => setLoanSummary(null));

        } catch (error) {
            console.error('Error in fetchData:', error);
        } finally {
            hasLoaded.current = true;
            setLoading(false);
        }
    }, []);

    // Fetch data when screen comes into focus
    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [fetchData])
    );

    // Re-calculate financials when period or raw data changes
    useEffect(() => {
        calculateFinancials();
    }, [selectedPeriod, rawTransactions, categories, colors]);

    const getCategoryStyles = (categoryName, type) => {
        const foundCategory = categories.find(c => c.name === categoryName && (!type || c.type === type || !c.type));

        if (foundCategory) {
            return {
                icon: foundCategory.icon,
                color: foundCategory.color,
                bg: withAlpha(foundCategory.color, 0.14)
            };
        }

        // Fallback for hardcoded defaults if DB is empty or miss
        const defaults = {
            'Transfer': { icon: 'exchange', color: colors.transfer, bg: colors.transferLight },
            'Food': { icon: 'cutlery', color: colors.expense, bg: colors.expenseLight },
            'Shopping': { icon: 'shopping-bag', color: '#F59E0B', bg: withAlpha('#F59E0B', 0.14) },
        };
        return defaults[categoryName] || { icon: 'tag', color: colors.textSecondary, bg: colors.inputBackground };
    };




    const calculateFinancials = () => {
        const now = new Date();
        let start, end;

        switch (selectedPeriod) {
            case 'Today':
                start = startOfDay(now);
                end = endOfDay(now);
                break;
            case 'Week':
                start = startOfWeek(now, { weekStartsOn: 1 });
                end = endOfWeek(now, { weekStartsOn: 1 });
                break;
            case 'Month':
                start = startOfMonth(now);
                end = endOfMonth(now);
                break;
            case 'Year':
                start = startOfYear(now);
                end = endOfYear(now);
                break;
            default: // 'All' or fallback
                start = new Date(0); // Epoch
                end = new Date(8640000000000000); // Max date
                break;
        }

        const filtered = rawTransactions.filter(item => {
            const date = new Date(item.created_at);
            return isWithinInterval(date, { start, end });
        });

        // Calculate Period Income/Expenses (Exclude transfers from these totals)
        const periodIncome = filtered
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + Number(t.amount), 0);

        const periodExpenses = filtered
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + Number(t.amount), 0);

        setTotalIncome(periodIncome);
        setTotalExpenses(periodExpenses);

        // Recent Transactions
        const recent = filtered.slice(0, 5).map(curr => {
            // Handle Transfer Styles
            if (curr.type === 'transfer') {
                return {
                    ...curr,
                    title: 'Transfer',
                    description: curr.description || 'Wallet Transfer',
                    displayAmount: curr.amount,
                    time: format(new Date(curr.created_at), 'dd MMM, hh:mm a'),
                    icon: 'exchange',
                    backgroundColor: colors.transferLight,
                    iconColor: colors.transfer,
                    type: 'transfer'
                };
            }

            const categoryStyle = getCategoryStyles(curr.category, curr.type);
            return {
                ...curr,
                title: curr.category,
                description: curr.description || curr.wallet,
                displayAmount: curr.type === 'expense' ? -Math.abs(curr.amount) : Math.abs(curr.amount),
                time: format(new Date(curr.created_at), 'dd MMM, hh:mm a'),
                icon: categoryStyle.icon,
                backgroundColor: categoryStyle.bg,
                iconColor: categoryStyle.color,
                type: curr.type
            };
        });

        setRecentTransactions(recent);
    };

    const handleTransactionPress = (transaction) => {
        setSelectedTransaction(transaction);
        setModalVisible(true);
    };

    const handleEdit = () => {
        setModalVisible(false);
        if (!selectedTransaction) return;

        let screen;
        const params = {
            id: selectedTransaction.id,
            mode: 'edit',
            amount: selectedTransaction.amount.toString(),
            category: selectedTransaction.category,
            description: selectedTransaction.description || '',
            date: selectedTransaction.created_at, // Pass date
        };

        if (selectedTransaction.type === 'expense') {
            screen = '/(Common)/ExpenseScreen';
            params.wallet_id = selectedTransaction.wallet_id;
            params.wallet = selectedTransaction.wallet;
            params.is_repeat = selectedTransaction.is_repeat?.toString();
        } else if (selectedTransaction.type === 'income') {
            screen = '/(Common)/IncomeScreen';
            params.wallet_id = selectedTransaction.wallet_id;
            params.wallet = selectedTransaction.wallet;
            params.is_repeat = selectedTransaction.is_repeat?.toString(); // Assuming income might have repeat later
        } else if (selectedTransaction.type === 'transfer') {
            screen = '/(Common)/TransferScreen';
            params.from_wallet_id = selectedTransaction.from_wallet_id;
            params.to_wallet_id = selectedTransaction.to_wallet_id;
        }

        router.push({
            pathname: screen,
            params: params
        });
    };

    const handleDelete = () => {
        if (!selectedTransaction) return;

        confirmAction({
            title: "Delete Transaction",
            message: "Are you sure you want to delete this transaction?",
            confirmText: "Delete",
            destructive: true,
            onConfirm: async () => {
                try {
                    const table = selectedTransaction.type === 'expense'
                        ? 'expenses'
                        : selectedTransaction.type === 'transfer' ? 'transfers' : 'income';
                    const { error } = await supabase
                        .from(table)
                        .delete()
                        .eq('id', selectedTransaction.id);

                    if (error) throw error;

                    setModalVisible(false);
                    fetchData(); // Refresh data
                    showMessage("Deleted", "Transaction deleted successfully");
                } catch (error) {
                    console.error("Error deleting transaction:", error);
                    showMessage("Error", "Failed to delete transaction");
                }
            }
        });
    };

    const renderTransactionItem = (transaction, index) => {
        const amountColor = transaction.type === 'expense' ? colors.expense : transaction.type === 'income' ? colors.income : colors.transfer;
        const sign = transaction.type === 'expense' ? '-' : transaction.type === 'income' ? '+' : '';
        return (
            <FadeInView key={transaction.id} delay={stagger(index)}>
                <ScalePressable
                    style={[styles.transactionItem, { backgroundColor: colors.cardBackground, shadowColor: colors.shadow }]}
                    onPress={() => handleTransactionPress(transaction)}
                    scaleTo={0.98}
                >
                    <View style={[styles.transactionIcon, { backgroundColor: transaction.backgroundColor }]}>
                        <FontAwesome name={transaction.icon} size={20} color={transaction.iconColor} />
                    </View>
                    <View style={styles.transactionDetails}>
                        <Text style={[styles.transactionTitle, { color: colors.textPrimary }]} numberOfLines={1}>{transaction.title}</Text>
                        <Text style={[styles.transactionDescription, { color: colors.textSecondary }]} numberOfLines={1}>
                            {transaction.description}
                        </Text>
                    </View>
                    <View style={styles.transactionRight}>
                        <Text style={[styles.transactionAmount, { color: amountColor }]} numberOfLines={1}>
                            {sign}{currencySymbol}{Math.abs(transaction.displayAmount)}
                        </Text>
                        <Text style={[styles.transactionTime, { color: colors.textMuted }]}>{transaction.time}</Text>
                    </View>
                </ScalePressable>
            </FadeInView>
        );
    };

    const greeting = (() => {
        const h = new Date().getHours();
        if (h < 12) return 'Good morning';
        if (h < 18) return 'Good afternoon';
        return 'Good evening';
    })();

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Greeting */}
                <FadeInView style={styles.topRow}>
                    <View>
                        <Text style={[styles.greeting, { color: colors.textSecondary }]}>{greeting}</Text>
                        <Text style={[styles.username, { color: colors.textPrimary }]}>{username || 'Welcome back'}</Text>
                    </View>
                    <ScalePressable
                        style={[styles.avatar, { backgroundColor: colors.primaryLight }]}
                        onPress={() => router.push('/(tab)/ProfileScreen')}
                    >
                        <Text style={[styles.avatarText, { color: colors.primary }]}>
                            {(username || 'S').charAt(0).toUpperCase()}
                        </Text>
                    </ScalePressable>
                </FadeInView>

                {/* Balance card */}
                <FadeInView delay={80} style={styles.heroWrap}>
                    <LinearGradient
                        colors={colors.gradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[styles.heroCard, { shadowColor: colors.primary }]}
                    >
                        <View style={[styles.heroBlob, { top: -60, right: -40 }]} />
                        <View style={[styles.heroBlob, { bottom: -80, left: -30, width: 160, height: 160 }]} />

                        <Text style={styles.balanceLabel}>Total balance</Text>
                        <CountUpText value={balance} prefix={currencySymbol} style={styles.balanceAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} />

                        <View style={styles.cardsContainer}>
                            <View style={styles.statCard}>
                                <View style={styles.statIcon}>
                                    <FontAwesome name="arrow-down" size={14} color="#FFFFFF" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cardLabel} numberOfLines={1}>Income</Text>
                                    <Text style={styles.cardAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{currencySymbol}{totalIncome.toFixed(2)}</Text>
                                </View>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.statCard}>
                                <View style={styles.statIcon}>
                                    <FontAwesome name="arrow-up" size={14} color="#FFFFFF" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cardLabel} numberOfLines={1}>Expenses</Text>
                                    <Text style={styles.cardAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{currencySymbol}{totalExpenses.toFixed(2)}</Text>
                                </View>
                            </View>
                        </View>
                    </LinearGradient>
                </FadeInView>

                {/* Loans summary */}
                {loanSummary && loanSummary.openCount > 0 && (
                    <FadeInView delay={120} style={styles.section}>
                        <ScalePressable
                            scaleTo={0.98}
                            onPress={() => router.push('/(Common)/LoansScreen')}
                            style={[styles.loanCard, { backgroundColor: colors.cardBackground, borderColor: loanSummary.overdueCount ? colors.expense : colors.border }]}
                        >
                            <View style={[styles.loanIcon, { backgroundColor: colors.primaryLight }]}>
                                <FontAwesome name="handshake-o" size={18} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.loanTitle, { color: colors.textPrimary }]}>
                                    Loans{loanSummary.overdueCount ? ` · ${loanSummary.overdueCount} overdue` : ''}
                                </Text>
                                <Text style={[styles.loanSub, { color: colors.textSecondary }]} numberOfLines={1}>
                                    {loanSummary.owedToYou > 0 ? `Owed to you ${currencySymbol}${loanSummary.owedToYou.toFixed(2)}` : ''}
                                    {loanSummary.owedToYou > 0 && loanSummary.youOwe > 0 ? '  ·  ' : ''}
                                    {loanSummary.youOwe > 0 ? `You owe ${currencySymbol}${loanSummary.youOwe.toFixed(2)}` : ''}
                                </Text>
                            </View>
                            <FontAwesome name="angle-right" size={20} color={colors.textMuted} />
                        </ScalePressable>
                    </FadeInView>
                )}

                {/* Period Selector */}
                <FadeInView delay={160} style={styles.section}>
                    <View style={[styles.periodSelector, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        {['Today', 'Week', 'Month', 'Year'].map((period) => {
                            const active = selectedPeriod === period;
                            return (
                                <TouchableOpacity
                                    key={period}
                                    style={[styles.periodButton, active && { backgroundColor: colors.primary }]}
                                    onPress={() => setSelectedPeriod(period)}
                                    activeOpacity={0.8}
                                >
                                    <Text numberOfLines={1} style={[styles.periodText, { color: active ? colors.onPrimary : colors.textSecondary }, active && styles.periodTextActive]}>
                                        {period}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </FadeInView>

                {/* Recent Transaction Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent transactions</Text>
                        <TouchableOpacity
                            style={[styles.seeAllButton, { backgroundColor: colors.primaryLight }]}
                            onPress={() => router.push("/(tab)/TransactionScreen")}
                        >
                            <Text style={[styles.seeAllText, { color: colors.primary }]}>See all</Text>
                        </TouchableOpacity>
                    </View>

                    {recentTransactions.length === 0 ? (
                        <FadeInView style={[styles.emptyContainer, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                            <View style={[styles.emptyIcon, { backgroundColor: colors.primaryLight }]}>
                                <FontAwesome name="inbox" size={24} color={colors.primary} />
                            </View>
                            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No transactions {selectedPeriod === 'Today' ? 'today' : 'in this period'}</Text>
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Tap the + button to add one.</Text>
                        </FadeInView>
                    ) : (
                        recentTransactions.map(renderTransactionItem)
                    )}
                </View>

                {/* Extra padding for bottom tab bar */}
                <View style={{ height: 110 }} />
            </ScrollView>

            <TransactionActionModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onEdit={handleEdit}
                onDelete={handleDelete}
                transaction={selectedTransaction}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingBottom: 20, ...contentContainer },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: headerTop(12),
        paddingHorizontal: 20,
        marginBottom: 18,
    },
    greeting: { fontSize: 14, marginBottom: 2 },
    username: { fontSize: 22, fontWeight: '700' },
    avatar: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 18, fontWeight: '700' },
    heroWrap: { paddingHorizontal: 20 },
    heroCard: {
        borderRadius: 28,
        padding: isSmallDevice ? 16 : 22,
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.3,
        shadowRadius: 24,
        elevation: 10,
    },
    heroBlob: {
        position: 'absolute',
        width: 200,
        height: 200,
        borderRadius: 100,
        backgroundColor: 'rgba(255,255,255,0.09)',
    },
    balanceLabel: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginBottom: 6 },
    balanceAmount: { fontSize: ms(36), fontWeight: '800', color: '#FFFFFF', marginBottom: 22, letterSpacing: 0.3 },
    cardsContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.14)',
        borderRadius: 20,
        padding: isSmallDevice ? 10 : 14,
    },
    statCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
    statDivider: { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.25)', marginHorizontal: isSmallDevice ? 8 : 12 },
    statIcon: {
        width: isSmallDevice ? 28 : 34,
        height: isSmallDevice ? 28 : 34,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.22)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardLabel: { fontSize: ms(12), color: 'rgba(255,255,255,0.8)', marginBottom: 2 },
    cardAmount: { fontSize: ms(16), fontWeight: '700', color: '#FFFFFF' },
    section: { paddingHorizontal: 20, marginTop: 24 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    sectionTitle: { fontSize: 18, fontWeight: '700' },
    seeAllButton: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
    seeAllText: { fontSize: 13, fontWeight: '700' },
    periodSelector: { flexDirection: 'row', padding: 5, borderRadius: 18, borderWidth: 1 },
    periodButton: { flex: 1, paddingVertical: 10, borderRadius: 14, alignItems: 'center' },
    periodText: { fontSize: ms(14), fontWeight: '500' },
    periodTextActive: { fontWeight: '700' },
    transactionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 20,
        marginBottom: 10,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 1,
    },
    transactionIcon: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    transactionDetails: { flex: 1, marginRight: 8 },
    transactionTitle: { fontSize: 15, fontWeight: '600', marginBottom: 3 },
    transactionDescription: { fontSize: 13 },
    transactionRight: { alignItems: 'flex-end', maxWidth: '42%' },
    transactionAmount: { fontSize: 15, fontWeight: '700', marginBottom: 3 },
    transactionTime: { fontSize: 12 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loanCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 20, borderWidth: 1 },
    loanIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    loanTitle: { fontSize: ms(15), fontWeight: '700', marginBottom: 2 },
    loanSub: { fontSize: ms(13) },
    emptyContainer: { paddingVertical: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderStyle: 'dashed' },
    emptyIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
    emptyTitle: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
    emptyText: { fontSize: 13 },
});
