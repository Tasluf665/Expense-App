import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Modal,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    Alert,
    Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSelector } from 'react-redux';
import { supabase } from '../../lib/supabase';
import { AppAlert } from '../../utils/dialogs';
import useAppTheme from '../../utils/useAppTheme';
import BottomSheet from '../../components/BottomSheet';
import { headerTop, ms, contentContainer } from '../../utils/responsive';

export default function DetailsScreen() {
    const { colors } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);
    const router = useRouter();
    const [showEditModal, setShowEditModal] = useState(false);
    const currencySymbol = useSelector((state) => state.currency.symbol);

    const params = useLocalSearchParams();

    // Sample transaction data (can be passed as params)
    const [transaction, setTransaction] = useState({
        type: params.type || 'Expense',
        amount: params.amount || 120,
        description: params.description || 'Buy some grocery',
        date: params.date || 'Saturday 4 June 2021',
        time: params.time || '16:20',
        category: params.category || 'Shopping',
        wallet: params.wallet || 'Wallet',
        detailedDescription: 'Amet minim mollit non deserunt ullamco est sit aliqua dolor do amet sint. Velit officia consequat duis enim velit mollit. Exercitation veniam consequat sunt nostrud amet.',
        isExpense: params.isExpense === 'true' || params.isExpense === true,
    });

    // Edit modal state
    const [editAmount, setEditAmount] = useState(String(transaction.amount));
    const [editDescription, setEditDescription] = useState(transaction.description);
    const [selectedCategory, setSelectedCategory] = useState(transaction.category);
    const [selectedWallet, setSelectedWallet] = useState(transaction.wallet);
    const [isRepeatEnabled, setIsRepeatEnabled] = useState(false);
    const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
    const [showWalletDropdown, setShowWalletDropdown] = useState(false);

    const [categories, setCategories] = useState([]);
    const [wallets, setWallets] = useState([]);
    const [loading, setLoading] = useState(false);

    // Fetch Lists for Dropdowns
    React.useEffect(() => {
        const fetchData = async () => {
            try {
                const { data: catData } = await supabase.from('categories').select('*');
                if (catData) setCategories(catData);

                const { data: wallData } = await supabase.from('wallets').select('*');
                if (wallData) setWallets(wallData);
            } catch (e) {
                console.error("Error fetching lists", e);
            }
        };
        fetchData();
    }, []);

    const handleEditPress = () => {
        setEditAmount(String(transaction.amount));
        setEditDescription(transaction.description);
        setSelectedCategory(transaction.category);
        setSelectedWallet(transaction.wallet);
        setShowEditModal(true);
    };

    const handleSaveChanges = async () => {
        setLoading(true);
        try {
            // Find wallet_id for the selected wallet name
            const walletObj = wallets.find(w => w.name === selectedWallet);
            const newWalletId = walletObj ? walletObj.id : null;

            // Determine table
            let table = 'expenses';
            if (transaction.type === 'Income') table = 'income';
            if (transaction.type === 'Transfer') table = 'transfers';

            if (table === 'transfers') {
                // For now, transfers just update the record, complex balance logic skipped for MVP
                const { error } = await supabase
                    .from(table)
                    .update({
                        amount: parseFloat(editAmount),
                        description: editDescription,
                        // Wallet update not supported for transfer edits in this simple view yet
                    })
                    .eq('id', params.id);
                if (error) throw error;
            } else {
                // Fetch ORIGINAL transaction to get old amount and old wallet_id
                const { data: oldData, error: fetchError } = await supabase
                    .from(table)
                    .select('wallet_id, amount')
                    .eq('id', params.id)
                    .single();

                if (fetchError) throw fetchError;

                const oldAmount = parseFloat(oldData.amount);
                const newAmount = parseFloat(editAmount);
                const oldWalletId = oldData.wallet_id;

                // Update Transaction
                const updatePayload = {
                    amount: newAmount,
                    description: editDescription,
                    category: selectedCategory,
                };
                if (newWalletId) updatePayload.wallet_id = newWalletId;

                const { error: updateError } = await supabase
                    .from(table)
                    .update(updatePayload)
                    .eq('id', params.id);

                if (updateError) throw updateError;


                // Update Wallet Balances (Handled by DB Triggers now)
            }

            // Update local state
            setTransaction({
                ...transaction,
                amount: parseFloat(editAmount),
                description: editDescription,
                category: selectedCategory,
                wallet: selectedWallet,
            });
            setShowEditModal(false);
            AppAlert.alert("Success", "Transaction and wallet balance updated!");
        } catch (error) {
            console.error('Error updating transaction:', error);
            alert("Failed to update transaction.");
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteTransaction = async () => {
        AppAlert.alert(
            "Delete Transaction",
            "Are you sure you want to delete this transaction?",
            [
                {
                    text: "Cancel",
                    style: "cancel"
                },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            let table = 'expenses';
                            if (transaction.type === 'Income') table = 'income';
                            if (transaction.type === 'Transfer') table = 'transfers';

                            const { error } = await supabase
                                .from(table)
                                .delete()
                                .eq('id', params.id);

                            if (error) throw error;

                            alert("Transaction deleted successfully!");
                            router.back();
                        } catch (error) {
                            console.error('Error deleting transaction:', error);
                            alert("Failed to delete transaction.");
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Header with Red Gradient */}
                <LinearGradient
                    colors={transaction.isExpense ? colors.expenseGradient : colors.incomeGradient}
                    style={styles.header}
                >
                    {/* Top Controls */}
                    <View style={styles.headerControls}>
                        <TouchableOpacity onPress={() => router.back()}>
                            <FontAwesome name="arrow-left" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>Detail Transaction</Text>
                        <TouchableOpacity onPress={handleDeleteTransaction}>
                            <FontAwesome name="trash" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                    </View>

                    {/* Amount */}
                    <View style={styles.amountSection}>
                        <Text style={styles.amountLabel}>{currencySymbol}{transaction.amount}</Text>
                    </View>

                    {/* Description and Date/Time */}
                    <View style={styles.descriptionSection}>
                        <Text style={styles.dateTimeText}>
                            {transaction.date} {transaction.time}
                        </Text>
                    </View>
                </LinearGradient>

                {/* Details Card */}
                <View style={styles.detailsCard}>
                    {/* Type, Category, Wallet Row */}
                    <View style={styles.infoRow}>
                        <View style={styles.infoColumn}>
                            <Text style={styles.infoLabel}>Type</Text>
                            <Text style={styles.infoValue}>{transaction.type}</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.infoColumn}>
                            <Text style={styles.infoLabel}>Category</Text>
                            <Text style={styles.infoValue}>{transaction.category}</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.infoColumn}>
                            <Text style={styles.infoLabel}>Wallet</Text>
                            <Text style={styles.infoValue}>{transaction.wallet}</Text>
                        </View>
                    </View>

                    {/* Dashed Divider */}
                    <View style={styles.dashedDivider} />

                    {/* Description Section */}
                    <View style={styles.descriptionSection2}>
                        <Text style={styles.descriptionTitle}>Description</Text>
                        <Text style={styles.descriptionContent}>
                            {transaction.description}
                        </Text>
                    </View>

                    {/* Edit Button */}
                    <TouchableOpacity
                        style={styles.editButton}
                        onPress={handleEditPress}
                    >
                        <Text style={styles.editButtonText}>Edit</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            {/* Edit Modal */}
            <BottomSheet visible={showEditModal} onClose={() => setShowEditModal(false)}>
                    <View style={[styles.editModalContent, styles.sheetReset]}>

                        {/* Modal Header */}
                        <View style={styles.editModalHeader}>
                            <Text style={styles.editModalTitle}>Edit Transaction</Text>
                            <TouchableOpacity onPress={() => setShowEditModal(false)}>
                                <FontAwesome name="times" size={22} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>

                        {/* Edit Form */}
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.editFormContent}
                        >
                            {/* Amount Input */}
                            <View style={styles.editSection}>
                                <Text style={styles.editSectionLabel}>Amount</Text>
                                <View style={styles.amountInputContainer}>
                                    <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                                    <TextInput
                                        style={styles.amountEditInput}
                                        placeholder="0"
                                        placeholderTextColor={colors.textMuted}
                                        value={editAmount}
                                        onChangeText={setEditAmount}
                                        keyboardType="decimal-pad"
                                        maxLength={10}
                                    />
                                </View>
                            </View>

                            {/* Description Input */}
                            <View style={styles.editSection}>
                                <Text style={styles.editSectionLabel}>Description</Text>
                                <TextInput
                                    style={styles.descriptionEditInput}
                                    placeholder="Description"
                                    placeholderTextColor={colors.textMuted}
                                    value={editDescription}
                                    onChangeText={setEditDescription}
                                />
                            </View>

                            {/* Category Dropdown */}
                            <View style={styles.editSection}>
                                <Text style={styles.editSectionLabel}>Category</Text>
                                <TouchableOpacity
                                    style={styles.editDropdown}
                                    onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
                                >
                                    <Text style={styles.editDropdownText}>{selectedCategory}</Text>
                                    <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />
                                </TouchableOpacity>

                                {/* Category Dropdown Menu */}
                                {showCategoryDropdown && (
                                    <View style={styles.editDropdownMenu}>
                                        {categories.map((category) => (
                                            <TouchableOpacity
                                                key={category.id}
                                                style={styles.editDropdownItem}
                                                onPress={() => {
                                                    setSelectedCategory(category.name);
                                                    setShowCategoryDropdown(false);
                                                }}
                                            >
                                                <FontAwesome
                                                    name={category.icon}
                                                    size={16}
                                                    color={colors.primary}
                                                />
                                                <Text style={styles.editDropdownItemText}>
                                                    {category.name}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>

                            {/* Wallet Dropdown */}
                            <View style={styles.editSection}>
                                <Text style={styles.editSectionLabel}>Wallet</Text>
                                <TouchableOpacity
                                    style={styles.editDropdown}
                                    onPress={() => setShowWalletDropdown(!showWalletDropdown)}
                                >
                                    <Text style={styles.editDropdownText}>{selectedWallet}</Text>
                                    <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />
                                </TouchableOpacity>

                                {/* Wallet Dropdown Menu */}
                                {showWalletDropdown && (
                                    <View style={styles.editDropdownMenu}>
                                        {wallets.map((wallet) => (
                                            <TouchableOpacity
                                                key={wallet.id}
                                                style={styles.editDropdownItem}
                                                onPress={() => {
                                                    setSelectedWallet(wallet.name);
                                                    setShowWalletDropdown(false);
                                                }}
                                            >
                                                <FontAwesome name="wallet" size={16} color={colors.primary} />
                                                <Text style={styles.editDropdownItemText}>
                                                    {wallet.name}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>


                        </ScrollView>

                        {/* Action Buttons */}
                        <View style={styles.editButtonContainer}>
                            <TouchableOpacity
                                style={styles.cancelButton}
                                onPress={() => setShowEditModal(false)}
                            >
                                <Text style={styles.cancelButtonText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.saveButton, { opacity: loading ? 0.7 : 1 }]}
                                onPress={handleSaveChanges}
                                disabled={loading}
                            >
                                <Text style={styles.saveButtonText}>{loading ? "Saving..." : "Save Changes"}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
            </BottomSheet>
        </KeyboardAvoidingView>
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
    scrollContent: {
        paddingBottom: 30,
    },
    header: {
        paddingTop: headerTop(8),
        paddingHorizontal: 20,
        paddingBottom: 40,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
    },
    headerControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 40,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: c.onPrimary,
    },
    amountSection: {
        alignItems: 'center',
        marginBottom: 20,
    },
    amountLabel: {
        fontSize: ms(48),
        fontWeight: 'bold',
        color: c.onPrimary,
    },
    descriptionSection: {
        alignItems: 'center',
    },
    descriptionText: {
        fontSize: 16,
        fontWeight: '600',
        color: c.onPrimary,
        marginBottom: 8,
    },
    dateTimeText: {
        fontSize: 13,
        color: 'rgba(255, 255, 255, 0.8)',
    },
    detailsCard: {
        marginHorizontal: 20,
        marginTop: -30,
        backgroundColor: c.cardBackground,
        borderRadius: 20,
        paddingHorizontal: 20,
        paddingTop: 30,
        paddingBottom: 20,
        shadowColor: c.shadow,
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    infoColumn: {
        flex: 1,
        alignItems: 'center',
    },
    infoLabel: {
        fontSize: 13,
        color: c.textSecondary,
        marginBottom: 8,
    },
    infoValue: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
    },
    divider: {
        width: 1,
        height: 40,
        backgroundColor: c.border,
        marginHorizontal: 12,
    },
    dashedDivider: {
        height: 1,
        backgroundColor: c.border,
        marginBottom: 20,
        borderStyle: 'dashed',
        borderWidth: 1,
        borderColor: c.border,
    },
    descriptionSection2: {
        marginBottom: 20,
    },
    descriptionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
        marginBottom: 12,
    },
    descriptionContent: {
        fontSize: 14,
        color: c.textSecondary,
        lineHeight: 22,
    },
    editButton: {
        backgroundColor: c.primary,
        paddingVertical: 16,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 20,
    },
    editButtonText: {
        fontSize: 18,
        fontWeight: '600',
        color: c.onPrimary,
    },
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: c.overlay,
    },
    overlay: {
        flex: 1,
    },
    editModalContent: {
        backgroundColor: c.cardBackground,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingBottom: 30,
        maxHeight: SCREEN_H * 0.85,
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
    editModalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    editModalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: c.textPrimary,
    },
    editFormContent: {
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    editSection: {
        marginBottom: 20,
    },
    editSectionLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: c.textPrimary,
        marginBottom: 8,
    },
    amountInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        paddingHorizontal: 16,
        backgroundColor: c.inputBackground,
    },
    currencySymbol: {
        fontSize: 20,
        fontWeight: 'bold',
        color: c.textPrimary,
        marginRight: 8,
    },
    amountEditInput: {
        flex: 1,
        fontSize: 18,
        fontWeight: '600',
        color: c.textPrimary,
        paddingVertical: 12,
    },
    descriptionEditInput: {
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 14,
        color: c.textPrimary,
        backgroundColor: c.inputBackground,
    },
    editDropdown: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        backgroundColor: c.inputBackground,
    },
    editDropdownText: {
        fontSize: 14,
        color: c.textPrimary,
        fontWeight: '500',
    },
    editDropdownMenu: {
        backgroundColor: c.inputBackground,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        marginTop: 8,
        overflow: 'hidden',
        marginBottom: 16,
    },
    editDropdownItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    editDropdownItemText: {
        fontSize: 14,
        color: c.textPrimary,
    },
    editRepeatContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        paddingHorizontal: 16,
        backgroundColor: c.inputBackground,
    },
    editRepeatLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: c.textPrimary,
        marginBottom: 4,
    },
    editRepeatSubtext: {
        fontSize: 12,
        color: c.textSecondary,
    },
    editToggle: {
        width: 50,
        height: 28,
        borderRadius: 14,
        backgroundColor: c.inputBackground,
        justifyContent: 'center',
        paddingHorizontal: 2,
    },
    editToggleActive: {
        backgroundColor: c.primaryLight,
    },
    editToggleCircle: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: c.cardBackground,
    },
    editToggleCircleActive: {
        alignSelf: 'flex-end',
    },
    editButtonContainer: {
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    cancelButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: c.border,
        backgroundColor: c.inputBackground,
    },
    cancelButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
    },
    saveButton: {
        flex: 1,
        backgroundColor: c.primary,
        paddingVertical: 14,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    saveButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: c.onPrimary,
    },
});
