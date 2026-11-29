import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { showMessage } from '../../utils/dialogs';
import { useSelector } from 'react-redux';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { format } from 'date-fns';
import DatePickerField from '../../components/DatePickerField';
import CommonButton from '../../components/CommonButton';
import { FadeInView } from '../../components/Motion';
import { withAlpha } from '../../constant/Palettes';

import { useLocalSearchParams } from 'expo-router';

export default function ExpenseScreen() {
    const params = useLocalSearchParams();
    const isEditMode = params.mode === 'edit';

    const [amount, setAmount] = useState(params.amount || '');
    const [date, setDate] = useState(params.date ? new Date(params.date) : new Date());
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [description, setDescription] = useState(params.description || '');
    const [selectedWallet, setSelectedWallet] = useState(null);
    const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
    const [showWalletDropdown, setShowWalletDropdown] = useState(false);
    const router = useRouter();
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const { colors } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);

    const [categories, setCategories] = useState([]);

    // Fetch categories from Supabase
    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const { data, error } = await supabase
                    .from('categories')
                    .select('*')
                    .or('type.eq.expense,type.is.null'); // Fetch expense categories or generic ones

                if (error) throw error;

                if (data && data.length > 0) {
                    setCategories(data);
                } else {
                    // Fallback or seed default if empty?
                    // For now, let's just keep the state empty or show a static default if really needed.
                    // But preferably, we should have seeded the DB.
                    // Let's use a fallback local list if DB is empty to avoid broken UI on first load if seed failed.
                    const defaultCategories = [
                        { id: 1, name: 'Food', icon: 'cutlery', color: '#FF5555' },
                        { id: 2, name: 'Shopping', icon: 'shopping-bag', color: '#FFA500' },
                        { id: 3, name: 'Transport', icon: 'car', color: '#3B82F6' },
                    ];
                    setCategories(defaultCategories);
                }
            } catch (err) {
                console.error("Error fetching categories:", err);
            }
        };
        fetchCategories();
    }, []);

    // We need to change 'wallets' from const to state
    const [wallets, setWallets] = useState([]);

    useEffect(() => { // Fetch wallets
        const getWallets = async () => {
            try {
                const { data, error } = await supabase.from('wallets').select('*');
                if (error) throw error;
                if (data) setWallets(data);
            } catch (e) { console.error(e); }
        };
        getWallets();
    }, []);

    // Initialize selected items if in edit mode
    useEffect(() => {
        if (isEditMode) {
            if (params.category) {
                const category = categories.find(c => c.name === params.category);
                if (category) setSelectedCategory(category);
            }
            if (params.wallet_id && wallets.length > 0) {
                const wallet = wallets.find(w => w.id === params.wallet_id);
                if (wallet) setSelectedWallet(wallet);
            }
        }
    }, [isEditMode, wallets, categories, params]);

    const handleContinue = async () => {
        if (!amount || !selectedCategory || !selectedWallet) {
            alert('Please fill all required fields');
            return;
        }

        const expenseAmount = parseFloat(amount);
        let availableBalance = Number(selectedWallet.amount) || 0;
        // When editing, the old amount is refunded to the wallet first (DB trigger),
        // so it counts as available if the wallet is unchanged.
        if (isEditMode && selectedWallet.id === params.wallet_id) {
            availableBalance += parseFloat(params.amount || 0);
        }

        // Note: For edits, we are strictly checking against current wallet balance.
        // The DB trigger handles the actual balance update complexity.
        // Ideally we'd add back the old amount for the UI check if editing same wallet,
        // but for now strict check invalidating if (current < new) is safer/simpler.

        if (expenseAmount > availableBalance) {
            showMessage(
                "Insufficient Funds",
                "You do not have enough balance in this wallet."
            );
            return;
        }

        try {
            const { data: { user } } = await supabase.auth.getUser();

            if (!user) {
                alert('User not authenticated');
                return;
            }

            const payload = {
                user_id: user.id,
                amount: parseFloat(amount),
                category: selectedCategory.name,
                wallet_id: selectedWallet.id,
                wallet: selectedWallet.name,
                description: description,
                // On edit, we generally preserve created_at unless specific requirement, 
                // but checking original code: it was updating it, so we keep that behavior or just use the selected date.
                created_at: date.toISOString(),
            };

            let error;
            if (isEditMode) {
                // DB Trigger handles wallet updates now
                const { error: updateError } = await supabase
                    .from('expenses')
                    .update(payload)
                    .eq('id', params.id);
                error = updateError;

            } else {
                // DB Trigger handles wallet updates now
                const { error: insertError } = await supabase
                    .from('expenses')
                    .insert([payload]);
                error = insertError;
            }

            if (error) {
                console.error('Error saving expense:', error);
                alert(`Failed to ${isEditMode ? 'update' : 'add'} expense`);
            } else {
                alert(`Expense ${isEditMode ? 'updated' : 'added'} successfully`);
                router.back();
            }
        } catch (error) {
            console.error('Unexpected error:', error);
            alert('An unexpected error occurred: ' + error.message);
        }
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
                    colors={colors.expenseGradient}
                    style={styles.header}
                >
                    {/* Back Button */}
                    <View style={styles.headerTop}>
                        <TouchableOpacity onPress={() => router.back()}>
                            <FontAwesome name="arrow-left" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{isEditMode ? 'Edit Expense' : 'Expense'}</Text>
                        <View style={{ width: 24 }} />
                    </View>

                    {/* Amount Input Field */}
                    <Text style={styles.amountLabel}>How much?</Text>
                    <View style={styles.amountInputContainer}>
                        <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                        <TextInput
                            style={styles.amountInput}
                            placeholder="0"
                            placeholderTextColor="rgba(255, 255, 255, 0.5)"
                            value={amount}
                            onChangeText={setAmount}
                            keyboardType="decimal-pad"
                            maxLength={10}
                        />
                    </View>
                </LinearGradient>

                {/* Form Section */}
                <View style={styles.formSection}>
                    {/* Category Dropdown */}
                    <TouchableOpacity
                        style={styles.inputField}
                        onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
                    >
                        <Text
                            style={[
                                styles.inputLabel,
                                selectedCategory && styles.inputLabelSelected,
                            ]}
                        >
                            {selectedCategory ? selectedCategory.name : 'Category'}
                        </Text>
                        <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />
                    </TouchableOpacity>

                    {/* Category Dropdown Menu */}
                    {showCategoryDropdown && (
                        <FadeInView duration={220} from={-6} style={styles.dropdownMenu}>
                            {categories.map((category) => (
                                <TouchableOpacity
                                    key={category.id}
                                    style={styles.dropdownItem}
                                    onPress={() => {
                                        setSelectedCategory(category);
                                        setShowCategoryDropdown(false);
                                    }}
                                >
                                    <FontAwesome name={category.icon} size={16} color={category.color || colors.primary} />
                                    <Text style={styles.dropdownItemText}>{category.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </FadeInView>
                    )}

                    {/* Description Input */}
                    <TextInput
                        style={styles.descriptionInput}
                        placeholder="Description"
                        placeholderTextColor={colors.textMuted}
                        value={description}
                        onChangeText={setDescription}
                        multiline
                    />

                    {/* Wallet Dropdown */}
                    <TouchableOpacity
                        style={[styles.inputField, isEditMode && { opacity: 0.7 }]}
                        onPress={() => !isEditMode && setShowWalletDropdown(!showWalletDropdown)}
                        disabled={isEditMode}
                    >
                        <Text
                            style={[
                                styles.inputLabel,
                                selectedWallet && styles.inputLabelSelected,
                            ]}
                        >
                            {selectedWallet ? selectedWallet.name : 'Wallet'}
                        </Text>
                        {!isEditMode && <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />}
                    </TouchableOpacity>

                    {/* Wallet Dropdown Menu */}
                    {showWalletDropdown && (
                        <FadeInView duration={220} from={-6} style={styles.dropdownMenu}>
                            {wallets.map((wallet) => (
                                <TouchableOpacity
                                    key={wallet.id}
                                    style={styles.dropdownItem}
                                    onPress={() => {
                                        setSelectedWallet(wallet);
                                        setShowWalletDropdown(false);
                                    }}
                                >
                                    <FontAwesome name={wallet.icon || "bank"} size={16} color={wallet.color || colors.primary} />
                                    <Text style={styles.dropdownItemText}>{wallet.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </FadeInView>
                    )}

                    {/* Date Picker */}
                    <DatePickerField value={date} onChange={setDate} />

                    {/* Continue Button */}
                    <CommonButton
                        title={isEditMode ? 'Update' : 'Continue'}
                        onPress={handleContinue}
                        backgroundColor={colors.expense}
                        textColor={colors.onPrimary}
                        style={styles.continueButton}
                    />
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: c.cardBackground,
    },
    scrollContent: {
        paddingBottom: 20,
    },
    header: {
        padding: 20,
        paddingTop: headerTop(10),
        paddingBottom: 64,
    },
    headerTop: {
        ...contentContainer,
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
    amountLabel: {
        ...contentContainer,
        fontSize: 16,
        color: 'rgba(255, 255, 255, 0.8)',
        marginBottom: 16,
    },
    amountInputContainer: {
        ...contentContainer,
        flexDirection: 'row',
        alignItems: 'center',
    },
    currencySymbol: {
        fontSize: ms(44),
        fontWeight: 'bold',
        color: c.onPrimary,
        marginRight: 8,
    },
    amountInput: {
        flex: 1,
        fontSize: ms(44),
        fontWeight: 'bold',
        color: c.onPrimary,
        padding: 0,
    },
    formSection: {
        ...contentContainer,
        paddingHorizontal: 20,
        paddingTop: 28,
        marginTop: -32,
        paddingBottom: 32,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        backgroundColor: c.cardBackground,
    },
    inputField: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 16,
        marginBottom: 16,
        backgroundColor: c.inputBackground,
    },
    inputLabel: {
        fontSize: 16,
        color: c.textMuted,
    },
    inputLabelSelected: {
        color: c.textPrimary,
        fontWeight: '500',
    },
    dropdownMenu: {
        backgroundColor: c.inputBackground,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        marginBottom: 16,
        overflow: 'hidden',
    },
    dropdownItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    dropdownItemText: {
        fontSize: 14,
        color: c.textPrimary,
    },
    descriptionInput: {
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 16,
        fontSize: 16,
        color: c.textPrimary,
        marginBottom: 16,
        backgroundColor: c.inputBackground,
        minHeight: 80,
        textAlignVertical: 'top',
    },
    repeatContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        marginBottom: 30,
    },
    repeatLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
        marginBottom: 4,
    },
    repeatSubtext: {
        fontSize: 13,
        color: c.textSecondary,
    },
    toggle: {
        width: 50,
        height: 28,
        borderRadius: 14,
        backgroundColor: c.inputBackground,
        justifyContent: 'center',
        paddingHorizontal: 2,
    },
    toggleActive: {
        backgroundColor: c.primaryLight,
    },
    toggleCircle: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
    },
    toggleCircleActive: {
        alignSelf: 'flex-end',
    },
    continueButton: {
        marginTop: 8,
        paddingVertical: 16,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    continueButtonText: {
        fontSize: 18,
        fontWeight: '600',
        color: c.onPrimary,
    },
});
