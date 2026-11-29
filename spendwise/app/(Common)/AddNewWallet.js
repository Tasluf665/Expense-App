import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Modal, Alert, ActivityIndicator } from 'react-native';
import { useSelector } from 'react-redux';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Colors from '../../constant/Colors';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { supabase } from '../../lib/supabase';
import { showMessage } from '../../utils/dialogs';
import { withAlpha } from '../../constant/Palettes';
import BottomSheet from '../../components/BottomSheet';
import CommonButton from '../../components/CommonButton';

export default function AddNewWallet() {
    const router = useRouter();
    const [balance, setBalance] = useState('0');
    const [name, setName] = useState('');
    const [accountType, setAccountType] = useState('Bank'); // Default
    const [modalVisible, setModalVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const { colors: colors, mode: themeMode } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);

    // Hardcoded for now, could be dynamic
    // Figma shows specific bank icons, we will use FontAwesome + Color as proxy or just generic icons for now
    // In a real app we might upload images or use a specific icon set
    const [selectedIcon, setSelectedIcon] = useState('bank');
    const [selectedColor, setSelectedColor] = useState(colors.primary);

    const accountTypes = ['Bank', 'Cash'];

    // Mapping fake bank names to icons/colors for UI impact matching Figma
    const providers = [
        { name: 'Revolut', icon: 'credit-card-alt', color: '#0075EB' },
        { name: 'Wise', icon: 'globe', color: '#9DCA00' },
        { name: 'Paypal', icon: 'paypal', color: '#003087' },
        { name: 'S-Bank', icon: 'bank', color: '#5266FA' },
        { name: 'ABN', icon: 'university', color: '#008573' },
        { name: 'Cash', icon: 'money', color: '#27AE60' },
    ];

    const handleSave = async () => {
        if (!name) {
            showMessage('Error', 'Please enter a wallet name');
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('No user logged in');

            const { error } = await supabase
                .from('wallets')
                .insert([
                    {
                        name: name,
                        amount: parseFloat(balance),
                        icon: selectedIcon,
                        color: selectedColor,
                        type: accountType,
                        user_id: user.id
                    }
                ]);

            if (error) throw error;

            router.back();
        } catch (error) {
            showMessage('Error', error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            {/* Header Background */}
            <View style={styles.headerBackground}>
                <View style={styles.headerTop}>
                    <TouchableOpacity onPress={() => router.back()}>
                        <FontAwesome name="arrow-left" size={24} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Add new account</Text>
                    <View style={{ width: 24 }} />
                </View>

                {/* Balance Input */}
                <View style={styles.balanceContainer}>
                    <Text style={styles.balanceLabel}>Balance</Text>
                    <View style={styles.amountWrapper}>
                        <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                        <TextInput
                            style={styles.amountInput}
                            value={balance}
                            onChangeText={setBalance}
                            keyboardType="numeric"
                            placeholderTextColor="rgba(255,255,255,0.7)"
                        />
                    </View>
                </View>
            </View>

            {/* Bottom Form Sheet */}
            <View style={[styles.formContainer, { backgroundColor: colors.background }]}>
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.formScroll}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                <TextInput
                    style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.textPrimary, borderColor: colors.border }]}
                    placeholder="Name"
                    placeholderTextColor={colors.textSecondary}
                    value={name}
                    onChangeText={setName}
                />

                <TouchableOpacity
                    style={[styles.inputSelector, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                    onPress={() => setModalVisible(true)}
                >
                    <Text style={[styles.inputText, { color: colors.textPrimary }]}>{accountType || 'Account Type'}</Text>
                    <FontAwesome name="chevron-down" size={16} color={colors.textSecondary} />
                </TouchableOpacity>

                {/* Provider Grid (simplified version of Figma's grid) */}
                <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Bank</Text>
                <View style={styles.providerGrid}>
                    {providers.map((p, index) => (
                        <TouchableOpacity
                            key={index}
                            style={[
                                styles.providerItem,
                                { backgroundColor: colors.cardBackground, borderColor: colors.border },
                                (selectedColor === p.color && selectedIcon === p.icon) && { ...styles.selectedProvider, backgroundColor: withAlpha(p.color, 0.12), borderColor: p.color }
                            ]}
                            onPress={() => {
                                setAccountType(p.name);
                                setSelectedIcon(p.icon);
                                setSelectedColor(p.color);
                            }}
                        >
                            <View style={[styles.providerIcon, { backgroundColor: withAlpha(p.color, 0.12) }]}>
                                <FontAwesome name={p.icon} size={20} color={p.color} />
                            </View>
                            <Text style={[styles.providerName, { color: colors.textPrimary }]}>{p.name}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View style={{ flex: 1 }} />

                <CommonButton title="Continue" onPress={handleSave} loading={loading} style={{ marginTop: 16 }} />
                </ScrollView>
            </View>

            {/* Account Type Sheet */}
            <BottomSheet visible={modalVisible} onClose={() => setModalVisible(false)}>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Account Type</Text>
                {accountTypes.map((type, index) => (
                    <TouchableOpacity
                        key={index}
                        style={[styles.modalItem, { borderBottomColor: colors.border }]}
                        onPress={() => {
                            setAccountType(type);
                            setModalVisible(false);
                        }}
                    >
                        <Text style={[styles.modalItemText, { color: accountType === type ? colors.primary : colors.textPrimary }]}>{type}</Text>
                        {accountType === type && <FontAwesome name="check" size={16} color={colors.primary} />}
                    </TouchableOpacity>
                ))}
                <TouchableOpacity style={[styles.closeButton, { backgroundColor: colors.inputBackground }]} onPress={() => setModalVisible(false)}>
                    <Text style={[styles.closeButtonText, { color: colors.textPrimary }]}>Close</Text>
                </TouchableOpacity>
            </BottomSheet>
        </View>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: c.primary, // Brand colour behind the header
    },
    headerBackground: {
        height: '40%', // Take up top portion
        paddingHorizontal: 20,
        paddingTop: headerTop(16),
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: c.onPrimary,
    },
    balanceContainer: {
        marginTop: 40,
        marginLeft: 10,
    },
    balanceLabel: {
        fontSize: 18,
        color: 'rgba(255,255,255,0.7)',
        fontWeight: '600',
        marginBottom: 10,
    },
    amountWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    currencySymbol: {
        fontSize: 64,
        fontWeight: 'bold',
        color: c.onPrimary,
        marginRight: 10,
    },
    amountInput: {
        fontSize: 64,
        fontWeight: 'bold',
        color: c.onPrimary,
        flex: 1,
    },
    formContainer: {
        flex: 1,
        backgroundColor: c.cardBackground,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        paddingHorizontal: 24,
        paddingTop: 24,
        marginTop: -30, // Overlap slightly
        overflow: 'hidden',
    },
    formScroll: {
        ...contentContainer,
        flexGrow: 1,
        paddingBottom: 32,
    },
    input: {
        backgroundColor: c.cardBackground,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 16,
        padding: 16,
        fontSize: 16,
        marginBottom: 16,
        color: c.textPrimary,
    },
    inputSelector: {
        backgroundColor: c.cardBackground,
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 16,
        padding: 16,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    inputText: {
        fontSize: 16,
        color: c.textPrimary,
    },
    sectionLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
        marginBottom: 12,
    },
    providerGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    providerItem: {
        width: '30%',
        backgroundColor: c.inputBackground,
        borderRadius: 8,
        padding: 10,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'transparent',
    },
    selectedProvider: {
        borderColor: c.primary,
        backgroundColor: c.primaryLight,
    },
    providerIcon: {
        width: 30,
        height: 30,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    providerName: {
        fontSize: 12,
        fontWeight: '500',
    },
    continueButton: {
        backgroundColor: c.primary,
        padding: 16,
        borderRadius: 16,
        alignItems: 'center',
        marginBottom: 20,
    },
    continueButtonText: {
        color: c.onPrimary,
        fontSize: 18,
        fontWeight: '600',
    },
    modalView: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: c.overlay,
    },
    modalContent: {
        backgroundColor: c.cardBackground,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
    },
    modalItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16,
        paddingHorizontal: 4,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
    },
    modalItemText: {
        fontSize: 17,
        fontWeight: '600',
    },
    closeButton: {
        marginTop: 20,
        padding: 15,
        backgroundColor: c.inputBackground,
        borderRadius: 10,
    },
    closeButtonText: {
        textAlign: 'center',
        fontSize: 16,
        fontWeight: '600',
    },
});
