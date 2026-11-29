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
    ActivityIndicator
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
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

export default function TransferScreen() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const { colors } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const isEditMode = params.mode === 'edit';

    const [amount, setAmount] = useState('');
    const [description, setDescription] = useState('');
    const [date, setDate] = useState(params.date ? new Date(params.date) : new Date());
    const [fromWallet, setFromWallet] = useState(null);
    const [toWallet, setToWallet] = useState(null);
    const [showFromDropdown, setShowFromDropdown] = useState(false);
    const [showToDropdown, setShowToDropdown] = useState(false);
    const [wallets, setWallets] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const fetchWallets = async () => {
            try {
                const { data, error } = await supabase.from('wallets').select('*');
                if (error) throw error;
                const fetchedWallets = data || [];
                setWallets(fetchedWallets);

                if (isEditMode && fetchedWallets.length > 0) {
                    if (params.amount) setAmount(params.amount);
                    if (params.description) setDescription(params.description);
                    if (params.date) setDate(new Date(params.date));

                    const fromW = fetchedWallets.find(w => w.id === params.from_wallet_id);
                    if (fromW) setFromWallet(fromW);

                    const toW = fetchedWallets.find(w => w.id === params.to_wallet_id);
                    if (toW) setToWallet(toW);
                }
            } catch (error) {
                console.error('Error fetching wallets:', error);
                showMessage('Error', 'Failed to load wallets');
            }
        };
        fetchWallets();
    }, [isEditMode, params]);

    const handleTransfer = async () => {
        if (!amount || !fromWallet || !toWallet) {
            showMessage('Error', 'Please fill all required fields');
            return;
        }

        if (fromWallet.id === toWallet.id) {
            showMessage('Error', 'Cannot transfer to the same wallet');
            return;
        }

        const transferAmount = parseFloat(amount);
        let availableBalance = Number(fromWallet.amount) || 0;

        // If editing and source wallet is same, add back old amount to check availability properly
        if (isEditMode && fromWallet.id === params.from_wallet_id) {
            availableBalance += parseFloat(params.amount || 0);
        }

        if (transferAmount > availableBalance) {
            showMessage('Error', 'Insufficient funds in source wallet');
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('User not authenticated');

            // Payload for both insert and update
            const payload = {
                from_wallet_id: fromWallet.id,
                to_wallet_id: toWallet.id,
                amount: transferAmount,
                description: description,
                user_id: user.id,
                created_at: date.toISOString(),
            };

            if (isEditMode) {
                // DB Trigger handles wallet updates now
                const { error: updateError } = await supabase
                    .from('transfers')
                    .update(payload)
                    .eq('id', params.id);
                if (updateError) throw updateError;

                showMessage('Success', 'Transfer updated successfully');

            } else {
                // DB Trigger handles wallet updates now
                const { error: transferError } = await supabase
                    .from('transfers')
                    .insert([payload]);

                if (transferError) throw transferError;

                showMessage('Success', 'Transfer completed successfully');
            }

            router.back();

        } catch (error) {
            console.error('Transfer error:', error);
            showMessage('Error', 'Failed to complete transfer: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Header */}
                <LinearGradient
                    colors={colors.transferGradient}
                    style={styles.header}
                >
                    <View style={styles.headerTop}>
                        <TouchableOpacity onPress={() => router.back()}>
                            <FontAwesome name="arrow-left" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{isEditMode ? 'Edit Transfer' : 'Transfer'}</Text>
                        <View style={{ width: 24 }} />
                    </View>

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
                        />
                    </View>
                </LinearGradient>

                <View style={styles.formSection}>
                    {/* From Wallet */}
                    <View style={{ zIndex: 2000 }}>
                        <Text style={styles.inputLabel}>From</Text>
                        <TouchableOpacity
                            style={styles.inputField}
                            onPress={() => {
                                setShowFromDropdown(!showFromDropdown);
                                setShowToDropdown(false);
                            }}
                        >
                            <Text style={[styles.inputText, fromWallet && styles.selectedText]}>
                                {fromWallet ? fromWallet.name : 'Select Wallet'}
                            </Text>
                            <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />
                        </TouchableOpacity>

                        {showFromDropdown && (
                            <FadeInView duration={220} from={-6} style={styles.dropdownMenu}>
                                {wallets.map((wallet) => (
                                    <TouchableOpacity
                                        key={wallet.id}
                                        style={styles.dropdownItem}
                                        onPress={() => {
                                            setFromWallet(wallet);
                                            setShowFromDropdown(false);
                                        }}
                                    >
                                        <View style={[styles.iconContainer, { backgroundColor: withAlpha(wallet.color || colors.primary, 0.14) }]}>
                                            <FontAwesome name={wallet.icon || 'bank'} size={14} color={wallet.color} />
                                        </View>
                                        <Text style={styles.dropdownItemText}>{wallet.name}</Text>
                                        <Text style={styles.balanceText}>{currencySymbol}{wallet.amount}</Text>
                                    </TouchableOpacity>
                                ))}
                            </FadeInView>
                        )}
                    </View>

                    {/* To Wallet */}
                    <View style={{ zIndex: 1000, marginTop: 16 }}>
                        <Text style={styles.inputLabel}>To</Text>
                        <TouchableOpacity
                            style={styles.inputField}
                            onPress={() => {
                                setShowToDropdown(!showToDropdown);
                                setShowFromDropdown(false);
                            }}
                        >
                            <Text style={[styles.inputText, toWallet && styles.selectedText]}>
                                {toWallet ? toWallet.name : 'Select Wallet'}
                            </Text>
                            <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />
                        </TouchableOpacity>

                        {showToDropdown && (
                            <FadeInView duration={220} from={-6} style={styles.dropdownMenu}>
                                {wallets
                                    .filter(w => !fromWallet || w.id !== fromWallet.id)
                                    .map((wallet) => (
                                        <TouchableOpacity
                                            key={wallet.id}
                                            style={styles.dropdownItem}
                                            onPress={() => {
                                                setToWallet(wallet);
                                                setShowToDropdown(false);
                                            }}
                                        >
                                            <View style={[styles.iconContainer, { backgroundColor: withAlpha(wallet.color || colors.primary, 0.14) }]}>
                                                <FontAwesome name={wallet.icon || 'bank'} size={14} color={wallet.color} />
                                            </View>
                                            <Text style={styles.dropdownItemText}>{wallet.name}</Text>
                                        </TouchableOpacity>
                                    ))}
                            </FadeInView>
                        )}
                    </View>

                    {/* Description */}
                    <View style={{ marginTop: 16 }}>
                        <TextInput
                            style={styles.descriptionInput}
                            placeholder="Description"
                            placeholderTextColor={colors.textMuted}
                            value={description}
                            onChangeText={setDescription}
                            multiline
                        />
                    </View>

                    {/* Date Picker */}
                    <View style={{ marginTop: 16 }}>
                        <Text style={styles.inputLabel}>Date</Text>
                        <DatePickerField value={date} onChange={setDate} />
                    </View>

                    {/* Submit Button */}
                    <CommonButton
                        title={isEditMode ? 'Update' : 'Continue'}
                        onPress={handleTransfer}
                        backgroundColor={colors.transfer}
                        textColor={colors.onPrimary}
                        loading={loading}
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
    inputLabel: {
        fontSize: 16,
        color: c.textMuted,
        marginBottom: 8,
    },
    inputField: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        backgroundColor: c.inputBackground,
    },
    inputText: {
        fontSize: 16,
        color: c.textMuted,
    },
    selectedText: {
        color: c.textPrimary,
        fontWeight: '500',
    },
    dropdownMenu: {
        position: 'absolute',
        top: 80,
        left: 0,
        right: 0,
        backgroundColor: c.cardBackground,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 12,
        zIndex: 3000,
        shadowColor: c.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
        maxHeight: 200,
    },
    dropdownItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    iconContainer: {
        width: 30,
        height: 30,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    dropdownItemText: {
        fontSize: 16,
        color: c.textPrimary,
        flex: 1,
    },
    balanceText: {
        fontSize: 14,
        color: c.textSecondary,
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
    continueButton: {
        marginTop: 8,
        paddingVertical: 16,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
    },
    continueButtonText: {
        fontSize: 18,
        fontWeight: '600',
        color: c.onPrimary,
    },
});
