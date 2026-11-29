import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    SectionList,
    Modal,
    FlatList,
    Dimensions,
} from 'react-native';
import { withAlpha } from '../../constant/Palettes';
import { FadeInView, ScalePressable, stagger } from '../../components/Motion';
import { confirmAction, showMessage } from '../../utils/dialogs';
import { useSelector } from 'react-redux';
import useAppTheme from '../../utils/useAppTheme';
import BottomSheet from '../../components/BottomSheet';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { useFocusEffect, router } from 'expo-router';
import TransactionActionModal from '../../components/TransactionActionModal';
import { useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { format, isToday, isYesterday, parseISO } from 'date-fns';

export default function TransactionScreen() {
    // Helper to generate last 12 months
    const generateLast12Months = () => {
        const months = [];
        const now = new Date();
        for (let i = 0; i < 12; i++) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push(format(d, 'MMM yyyy'));
        }
        return months;
    };

    const months = generateLast12Months();
    const [selectedMonth, setSelectedMonth] = useState(months[0]);
    const [showMonthModal, setShowMonthModal] = useState(false);
    const [showFilterModal, setShowFilterModal] = useState(false);
    const [filterBy, setFilterBy] = useState(null);
    const [sortBy, setSortBy] = useState(null);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [transactionSections, setTransactionSections] = useState([]);
    const [rawTransactions, setRawTransactions] = useState([]); // Declared rawTransactions state at the top
    const [loading, setLoading] = useState(true);
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const { colors: colors, mode: themeMode } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);

    // Modal State
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedTransaction, setSelectedTransaction] = useState(null);

    const filterOptions = ['Income', 'Expense', 'Transfer'];
    const sortOptions = ['Highest', 'Lowest', 'Newest', 'Oldest'];
    // const categories = ['Food', 'Shopping', 'Transportation', 'Entertainment', 'Bills', 'Salary', 'Bonus', 'Other']; // Removed hardcoded list

    const [categories, setCategories] = useState([]); // Dynamic categories state

    const getCategoryStyles = (categoryName, type) => {
        const foundCategory = categories.find(c => c.name === categoryName && (!type || c.type === type || !c.type));

        if (foundCategory) {
            return {
                icon: foundCategory.icon,
                color: foundCategory.color,
                bg: withAlpha(foundCategory.color, 0.14)
            };
        }

        const defaults = {
            'Food': { icon: 'cutlery', color: colors.expense, bg: colors.expenseLight },
            'Shopping': { icon: 'shopping-bag', color: '#F59E0B', bg: withAlpha('#F59E0B', 0.14) },
            'Transfer': { icon: 'exchange', color: colors.transfer, bg: colors.transferLight },
        };

        return defaults[categoryName] || { icon: 'tag', color: colors.textSecondary, bg: colors.inputBackground };
    };

    // Filter Logic
    const processTransactions = useCallback(() => {
        let data = [...rawTransactions];

        // 1. Filter by Month
        if (selectedMonth) {
            data = data.filter(item => {
                const date = parseISO(item.created_at);
                const monthName = format(date, 'MMM yyyy');
                return monthName === selectedMonth;
            });
        }

        // 2. Filter by Type (Income/Expense/Transfer)
        if (filterBy) {
            const typeMap = { 'Income': 'income', 'Expense': 'expense', 'Transfer': 'transfer' };
            if (typeMap[filterBy]) {
                data = data.filter(item => item.type === typeMap[filterBy]);
            }
        }

        // 3. Filter by Category
        if (selectedCategories.length > 0) {
            data = data.filter(item => selectedCategories.includes(item.category));
        }

        // 4. Sort
        if (sortBy) {
            switch (sortBy) {
                case 'Highest':
                    data.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
                    break;
                case 'Lowest':
                    data.sort((a, b) => Math.abs(a.amount) - Math.abs(b.amount));
                    break;
                case 'Newest':
                    data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
                    break;
                case 'Oldest':
                    data.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
                    break;
                default:
                    data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            }
        } else {
            // Default sort
            data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }

        // 5. Group by Date
        const grouped = data.reduce((acc, curr) => {
            const date = parseISO(curr.created_at);
            let title = format(date, 'dd MMM yyyy');

            if (isToday(date)) title = 'Today';
            if (isYesterday(date)) title = 'Yesterday';

            const existingSection = acc.find(s => s.title === title);

            let item;
            if (curr.type === 'transfer') {
                item = {
                    id: curr.id,
                    title: 'Transfer',
                    description: curr.description || 'Wallet Transfer',
                    amount: Math.abs(curr.amount),
                    time: format(date, 'dd MMM, hh:mm a'),
                    icon: 'exchange',
                    backgroundColor: colors.transferLight,
                    iconColor: colors.transfer,
                    type: 'transfer',
                    originalDate: curr.created_at,
                    from_wallet_id: curr.from_wallet_id,
                    to_wallet_id: curr.to_wallet_id,
                };
            } else {
                const categoryStyle = getCategoryStyles(curr.category, curr.type);
                item = {
                    id: curr.id,
                    title: curr.category,
                    description: curr.description || curr.wallet,
                    amount: curr.type === 'expense' ? -Math.abs(curr.amount) : Math.abs(curr.amount),
                    time: format(date, 'dd MMM, hh:mm a'),
                    icon: categoryStyle.icon,
                    backgroundColor: categoryStyle.bg,
                    iconColor: categoryStyle.color,
                    type: curr.type,
                    originalDate: curr.created_at,
                    category: curr.category,
                    wallet: curr.wallet,
                    wallet_id: curr.wallet_id,
                    is_repeat: curr.is_repeat,
                };
            }

            if (existingSection) {
                existingSection.data.push(item);
            } else {
                acc.push({ title, data: [item] });
            }
            return acc;
        }, []);

        setTransactionSections(grouped);
    }, [rawTransactions, selectedMonth, filterBy, sortBy, selectedCategories, categories, colors]); // Added categories dependency

    // Apply filters whenever state changes
    useEffect(() => {
        processTransactions();
    }, [processTransactions]);

    const fetchTransactions = async () => {
        try {
            setLoading(true);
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

            const { data: transfers, error: transferError } = await supabase
                .from('transfers')
                .select('*')
                .eq('user_id', user.id);

            // Fetch categories too
            const { data: fetchedCategories, error: categoryError } = await supabase
                .from('categories')
                .select('*')
                .or(`user_id.eq.${user.id},user_id.is.null`);

            if (expenseError || incomeError || transferError || categoryError) {
                console.error('Error fetching data:', expenseError || incomeError || transferError || categoryError);
                return;
            }

            if (fetchedCategories) {
                setCategories(fetchedCategories);
            }

            const allTransactions = [
                ...expenses.map(e => ({ ...e, type: 'expense' })),
                ...income.map(i => ({ ...i, type: 'income' })),
                ...(transfers || []).map(t => ({ ...t, type: 'transfer', category: 'Transfer' }))
            ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            setRawTransactions(allTransactions);

        } catch (error) {
            console.error('Error in fetchTransactions:', error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchTransactions();
        }, [])
    );

    const handleMonthSelect = (month) => {
        setSelectedMonth(month);
        setShowMonthModal(false);
    };

    const handleFilterSelect = (option) => {
        setFilterBy(option);
    };

    const handleSortSelect = (option) => {
        setSortBy(option);
    };

    const handleCategoryToggle = (category) => {
        if (selectedCategories.includes(category)) {
            setSelectedCategories(selectedCategories.filter(c => c !== category));
        } else {
            setSelectedCategories([...selectedCategories, category]);
        }
    };

    const handleReset = () => {
        setFilterBy(null);
        setSortBy(null);
        setSelectedCategories([]);
        setSelectedMonth(months[0]);
    };

    const handleApplyFilters = () => {
        setShowFilterModal(false);
    };

    const handleTransactionPress = (transaction) => {
        setSelectedTransaction(transaction);
        setModalVisible(true);
    };

    const handleEdit = () => {
        setModalVisible(false);
        if (!selectedTransaction) return;

        const t = selectedTransaction;
        const params = {
            id: t.id,
            mode: 'edit',
            amount: Math.abs(t.amount).toString(),
            category: t.category,
            description: t.type === 'transfer' ? (rawTransactions.find(r => r.id === t.id)?.description || '') : (rawTransactions.find(r => r.id === t.id)?.description || ''),
            date: t.originalDate,
        };
        let screen;
        if (t.type === 'expense' || t.type === 'income') {
            screen = t.type === 'expense' ? '/(Common)/ExpenseScreen' : '/(Common)/IncomeScreen';
            params.wallet_id = t.wallet_id;
            params.wallet = t.wallet;
            params.is_repeat = t.is_repeat?.toString();
        } else {
            screen = '/(Common)/TransferScreen';
            params.from_wallet_id = t.from_wallet_id;
            params.to_wallet_id = t.to_wallet_id;
        }
        router.push({ pathname: screen, params });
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
                    fetchTransactions(); // Refresh data
                    showMessage("Deleted", "Transaction deleted successfully");
                } catch (error) {
                    console.error("Error deleting transaction:", error);
                    showMessage("Error", "Failed to delete transaction");
                }
            }
        });
    };

    const renderTransactionItem = ({ item, index }) => (
        <FadeInView delay={stagger(index, 35, 300)}>
            <ScalePressable
                style={[styles.transactionItem, { backgroundColor: colors.cardBackground }]}
                onPress={() => handleTransactionPress(item)}
                scaleTo={0.98}
            >
                <View style={[styles.transactionIcon, { backgroundColor: item.backgroundColor }]}>
                    <FontAwesome name={item.icon} size={20} color={item.iconColor} />
                </View>
                <View style={styles.transactionDetails}>
                    <Text style={[styles.transactionTitle, { color: colors.textPrimary }]} numberOfLines={1}>{item.title}</Text>
                    <Text style={[styles.transactionDescription, { color: colors.textSecondary }]} numberOfLines={1}>
                        {item.description}
                    </Text>
                </View>
                <View style={styles.transactionRight}>
                    <Text
                        style={[
                            styles.transactionAmount,
                            { color: item.type === 'expense' ? colors.expense : item.type === 'income' ? colors.income : colors.transfer },
                        ]}
                    >
                        {item.type === 'expense' ? '-' : item.type === 'income' ? '+' : ''}{currencySymbol}{Math.abs(item.amount)}
                    </Text>
                    <Text style={[styles.transactionTime, { color: colors.textMuted }]}>{item.time}</Text>
                </View>
            </ScalePressable>
        </FadeInView>
    );

    const renderSectionHeader = ({ section: { title } }) => (
        <Text style={[styles.sectionHeader, { color: colors.textSecondary, backgroundColor: colors.background }]}>{title}</Text>
    );

    const renderMonthItem = ({ item }) => (
        <TouchableOpacity
            style={[
                styles.monthItem,
                { backgroundColor: selectedMonth === item ? colors.primaryLight : colors.cardBackground },
                selectedMonth === item && styles.monthItemSelected,
            ]}
            onPress={() => handleMonthSelect(item)}
        >
            <Text
                style={[
                    styles.monthItemText,
                    { color: selectedMonth === item ? colors.primary : colors.textPrimary },
                    selectedMonth === item && styles.monthItemTextSelected,
                ]}
            >
                {item}
            </Text>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.headerContainer, { backgroundColor: colors.background }]}>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Transactions</Text>

                {/* Month Filter and Filter Button */}
                <View style={styles.headerControls}>
                    <TouchableOpacity
                        style={[styles.monthButton, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                        onPress={() => setShowMonthModal(true)}
                    >
                        <Text style={[styles.monthButtonText, { color: colors.primary }]}>{selectedMonth}</Text>
                        <FontAwesome name="chevron-down" size={14} color={colors.primary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.filterButton, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                        onPress={() => setShowFilterModal(true)}
                    >
                        <FontAwesome name="sliders" size={20} color={(filterBy || sortBy || selectedCategories.length) ? colors.primary : colors.textPrimary} />
                        {(filterBy || sortBy || selectedCategories.length > 0) && <View style={[styles.filterBadge, { backgroundColor: colors.primary }]} />}
                    </TouchableOpacity>
                </View>

                {/* Financial Report Banner */}
                <ScalePressable style={[styles.reportBanner, { backgroundColor: colors.primaryLight }]} onPress={() => router.push('/(tab)/ExportScreen')}>
                    <View style={[styles.reportIcon, { backgroundColor: colors.primary }]}>
                        <FontAwesome name="bar-chart" size={14} color={colors.onPrimary} />
                    </View>
                    <Text style={[styles.reportText, { color: colors.primary }]}>See your financial report</Text>
                    <FontAwesome name="chevron-right" size={16} color={colors.primary} />
                </ScalePressable>
            </View>

            {/* Transaction List */}
            <SectionList
                sections={transactionSections}
                keyExtractor={(item) => item.id}
                renderItem={renderTransactionItem}
                renderSectionHeader={renderSectionHeader}
                scrollEnabled={true}
                contentContainerStyle={[styles.listContent, { paddingBottom: 110 }]}
                refreshing={loading}
                onRefresh={fetchTransactions}
                ListEmptyComponent={() => (
                    loading ? null : (
                        <View style={styles.emptyContainer}>
                            <View style={[styles.emptyIcon, { backgroundColor: colors.primaryLight }]}>
                                <FontAwesome name="inbox" size={24} color={colors.primary} />
                            </View>
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No transactions for this filter</Text>
                        </View>
                    )
                )}
            />

            {/* Month Selection Modal */}
            <BottomSheet visible={showMonthModal} onClose={() => setShowMonthModal(false)}>
                    <View style={[[styles.modalContent, { backgroundColor: colors.cardBackground }], styles.sheetReset]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Month</Text>
                            <TouchableOpacity onPress={() => setShowMonthModal(false)}>
                                <FontAwesome name="times" size={24} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>

                        <FlatList
                            data={months}
                            renderItem={renderMonthItem}
                            keyExtractor={(item) => item}
                            numColumns={3}
                            scrollEnabled={true}
                            contentContainerStyle={styles.monthGridContent}
                        />
                    </View>
            </BottomSheet>

            {/* Filter Modal */}
            <BottomSheet visible={showFilterModal} onClose={() => setShowFilterModal(false)}>
                    <View style={[[styles.filterModalContent, { backgroundColor: colors.cardBackground }], styles.sheetReset]}>

                        {/* Filter Header */}
                        <View style={styles.filterHeader}>
                            <Text style={[styles.filterTitle, { color: colors.textPrimary }]}>Filter Transaction</Text>
                            <TouchableOpacity onPress={handleReset}>
                                <Text style={[styles.resetButton, { color: colors.primary }]}>Reset</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.filterContent}
                        >
                            {/* Filter By Section */}
                            <View style={styles.filterSection}>
                                <Text style={[styles.filterSectionTitle, { color: colors.textPrimary }]}>Filter By</Text>
                                <View style={styles.filterButtonsContainer}>
                                    {filterOptions.map((option) => (
                                        <TouchableOpacity
                                            key={option}
                                            style={[
                                                styles.filterOptionButton,
                                                filterBy === option && styles.filterOptionButtonActive,
                                            ]}
                                            onPress={() => handleFilterSelect(option)}
                                        >
                                            <Text
                                                style={[
                                                    styles.filterOptionText,
                                                    filterBy === option && styles.filterOptionTextActive,
                                                ]}
                                            >
                                                {option}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Sort By Section */}
                            <View style={styles.filterSection}>
                                <Text style={[styles.filterSectionTitle, { color: colors.textPrimary }]}>Sort By</Text>
                                <View style={styles.sortButtonsContainer}>
                                    {sortOptions.map((option) => (
                                        <TouchableOpacity
                                            key={option}
                                            style={[
                                                styles.sortOptionButton,
                                                sortBy === option && styles.sortOptionButtonActive,
                                            ]}
                                            onPress={() => handleSortSelect(option)}
                                        >
                                            <Text
                                                style={[
                                                    styles.sortOptionText,
                                                    sortBy === option && styles.sortOptionTextActive,
                                                ]}
                                            >
                                                {option}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Category Section */}
                            <View style={styles.filterSection}>
                                <Text style={[styles.filterSectionTitle, { color: colors.textPrimary }]}>Category</Text>
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                                    {categories.map((cat) => (
                                        <TouchableOpacity
                                            key={cat.id}
                                            style={[
                                                styles.filterOptionButton,
                                                { minWidth: '40%' },
                                                selectedCategories.includes(cat.name) && styles.filterOptionButtonActive
                                            ]}
                                            onPress={() => handleCategoryToggle(cat.name)}
                                        >
                                            <Text style={[
                                                styles.filterOptionText,
                                                selectedCategories.includes(cat.name) && styles.filterOptionTextActive
                                            ]}>
                                                {cat.name.length > 15 ? cat.name.substring(0, 10) + '...' : cat.name}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        </ScrollView>

                        {/* Apply Button */}
                        <View style={styles.filterButtonContainer}>
                            <TouchableOpacity
                                style={[styles.applyButton, { backgroundColor: colors.primary }]}
                                onPress={handleApplyFilters}
                            >
                                <Text style={styles.applyButtonText}>Apply</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
            </BottomSheet>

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

const SCREEN_H = Dimensions.get('window').height;

const makeStyles = (c) => StyleSheet.create({
    // Content inside BottomSheet: the sheet already provides background, corners and padding
    sheetReset: {
        backgroundColor: 'transparent',
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
        marginHorizontal: -20,
        paddingTop: 0,
        marginTop: -6,
    },
    container: {
        flex: 1,
        backgroundColor: c.background,

    },
    headerContainer: {
        ...contentContainer,
        paddingHorizontal: 20,
        paddingTop: headerTop(16),
        paddingBottom: 20,
    },
    headerTitle: {
        fontSize: ms(26),
        fontWeight: 'bold',
        color: c.textPrimary,
        marginBottom: 20,
    },
    headerControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        marginBottom: 16,
    },
    monthButton: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: c.inputBackground,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        gap: 8,
    },
    monthButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: c.primary,
    },
    filterButton: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: c.inputBackground,
        borderWidth: 1,
        borderColor: c.border,
        justifyContent: 'center',
        alignItems: 'center',
    },
    reportBanner: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 16,
        backgroundColor: c.primaryLight,
        borderRadius: 16,
    },
    reportText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600',
        color: c.primary,
    },
    listContent: {
        ...contentContainer,
        paddingHorizontal: 20,
    },
    sectionHeader: {
        fontSize: 13,
        fontWeight: '700',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        color: c.textSecondary,
        paddingTop: 16,
        paddingBottom: 10,
    },
    transactionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 20,
        marginBottom: 10,
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 1,
    },
    filterBadge: {
        position: 'absolute',
        top: 10,
        right: 10,
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    reportIcon: {
        width: 30,
        height: 30,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    emptyIcon: {
        width: 52,
        height: 52,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    transactionIcon: {
        width: 48,
        height: 48,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    transactionDetails: {
        flex: 1,
    },
    transactionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
        marginBottom: 4,
    },
    transactionDescription: {
        fontSize: 13,
        color: c.textSecondary,
    },
    transactionRight: {
        alignItems: 'flex-end',
    },
    transactionAmount: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    transactionTime: {
        fontSize: 13,
        color: c.textSecondary,
    },
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: c.overlay,
    },
    overlay: {
        flex: 1,
    },
    modalContent: {
        backgroundColor: c.cardBackground,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingBottom: 30,
        maxHeight: SCREEN_H * 0.7,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 20,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: c.textPrimary,
    },
    monthGridContent: {
        paddingHorizontal: 20,
        paddingTop: 20,
        gap: 12
    },
    monthItem: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 8,
        marginHorizontal: 4,
        marginBottom: 8,
        borderRadius: 12,
        backgroundColor: c.inputBackground,
        borderWidth: 1,
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    monthItemSelected: {
        backgroundColor: c.primary,
        borderColor: c.primary,
    },
    monthItemText: {
        fontSize: 13,
        fontWeight: '600',
        color: c.textPrimary,
    },
    monthItemTextSelected: {
        color: c.onPrimary,
    },
    filterModalContent: {
        backgroundColor: c.cardBackground,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingBottom: 30,
        maxHeight: SCREEN_H * 0.82,
    },
    handleBar: {
        width: 48,
        height: 4,
        backgroundColor: c.border,
        borderRadius: 2,
        alignSelf: 'center',
        marginTop: 12,
        marginBottom: 8,
    },
    filterHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    filterTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: c.textPrimary,
    },
    resetButton: {
        fontSize: 14,
        fontWeight: '600',
        color: c.primary,
        backgroundColor: c.primaryLight,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    filterContent: {
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    filterSection: {
        marginBottom: 28,
    },
    filterSectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: c.textPrimary,
        marginBottom: 12,
    },
    filterButtonsContainer: {
        flexDirection: 'row',
        gap: 12,
    },
    filterOptionButton: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.inputBackground,
        alignItems: 'center',
    },
    filterOptionButtonActive: {
        backgroundColor: c.primary,
        borderColor: c.primary,
    },
    filterOptionText: {
        fontSize: 14,
        fontWeight: '600',
        color: c.textPrimary,
    },
    filterOptionTextActive: {
        color: c.onPrimary,
    },
    sortButtonsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    sortOptionButton: {
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.inputBackground,
    },
    sortOptionButtonActive: {
        backgroundColor: c.primary,
        borderColor: c.primary,
    },
    sortOptionText: {
        fontSize: 14,
        fontWeight: '600',
        color: c.textPrimary,
    },
    sortOptionTextActive: {
        color: c.onPrimary,
    },
    categorySelector: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.inputBackground,
    },
    categorySelectorText: {
        fontSize: 14,
        fontWeight: '600',
        color: c.textPrimary,
        flex: 1,
    },
    selectedCountText: {
        fontSize: 14,
        fontWeight: '600',
        color: c.primary,
        marginRight: 12,
    },
    filterButtonContainer: {
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    applyButton: {
        backgroundColor: c.primary,
        paddingVertical: 16,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    applyButtonText: {
        fontSize: 18,
        fontWeight: '600',
        color: c.onPrimary,
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 50,
    },
    emptyText: {
        fontSize: 16,
        fontStyle: 'italic',
    },
});
