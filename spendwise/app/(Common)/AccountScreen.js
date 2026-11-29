import React, { useState, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { supabase } from '../../lib/supabase';
import { useSelector } from 'react-redux';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { withAlpha } from '../../constant/Palettes';
import { FadeInView, stagger, CountUpText } from '../../components/Motion';
import CommonButton from '../../components/CommonButton';
import { LinearGradient } from 'expo-linear-gradient';

export default function AccountScreen() {
    const router = useRouter();
    const [wallets, setWallets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [totalBalance, setTotalBalance] = useState(0);
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const { colors: colors, mode: themeMode } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);

    const fetchWallets = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('wallets')
                .select('*')
                .order('created_at', { ascending: true });

            if (error) throw error;

            if (data) {
                setWallets(data);
                const total = data.reduce((sum, acc) => sum + (acc.amount || 0), 0);
                setTotalBalance(total);
            }
        } catch (error) {
            console.log('Error fetching wallets:', error.message);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchWallets();
        }, [])
    );


    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>


            {/* Top Navigation */}
            <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()}>
                    <FontAwesome name="arrow-left" size={22} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Wallets</Text>
                <View style={{ width: 24 }} />
            </View>

            {/* Balance Header */}
            <FadeInView style={styles.header}>
                <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.headerBackground, { shadowColor: colors.primary }]}>
                    <View style={styles.heroBlob} />
                    <Text style={styles.balanceLabel}>Total across {wallets.length} wallet{wallets.length === 1 ? '' : 's'}</Text>
                    <CountUpText value={totalBalance} prefix={currencySymbol} style={styles.balanceAmount} />
                </LinearGradient>
            </FadeInView>
            {/* Account List */}
            <ScrollView style={styles.listContainer}>
                {wallets.map((account, index) => (
                    <FadeInView key={account.id} delay={stagger(index)}>
                    <TouchableOpacity
                        style={[styles.accountItem, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                        onPress={() => router.push({
                            pathname: '/(Common)/AccountDetails',
                            params: {
                                id: account.id,
                                name: account.name,
                                amount: account.amount,
                                icon: account.icon,
                                color: account.color,
                                type: account.type
                            }
                        })}
                    >
                        <View style={styles.accountLeft}>
                            {/* Icon with dynamic background */}
                            <View style={[styles.iconContainer, { backgroundColor: withAlpha(account.color || colors.primary, 0.12) }]}>
                                <FontAwesome name={account.icon || 'bank'} size={20} color={account.color || colors.primary} />
                            </View>
                            <Text style={[styles.accountName, { color: colors.textPrimary }]}>{account.name}</Text>
                        </View>
                        <Text style={[styles.accountAmount, { color: Number(account.amount) < 0 ? colors.expense : colors.textPrimary }]}>{currencySymbol}{Number(account.amount).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</Text>
                    </TouchableOpacity>
                    </FadeInView>
                ))}
                <View style={{ height: 20 }} />
            </ScrollView>

            {/* Add Button */}
            <View style={styles.footer}>
                <CommonButton title="+  Add new wallet" onPress={() => router.push('/(Common)/AddNewWallet')} />
            </View>
        </View>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: c.background,
    },
    topBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: headerTop(12),
        paddingBottom: 16,
        zIndex: 10,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: c.textPrimary,
    },
    balanceLabel: {
        fontSize: 14,
        color: 'rgba(255,255,255,0.8)',
        marginBottom: 8,
    },
    balanceAmount: {
        fontSize: ms(34),
        fontWeight: '800',
        color: '#FFFFFF',
    },
    header: {
        ...contentContainer,
        paddingHorizontal: 20,
        marginBottom: 20,
    },
    headerBackground: {
        borderRadius: 28,
        paddingVertical: 28,
        alignItems: 'center',
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.28,
        shadowRadius: 20,
        elevation: 8,
    },
    heroBlob: {
        position: 'absolute',
        width: 200,
        height: 200,
        borderRadius: 100,
        top: -70,
        right: -50,
        backgroundColor: 'rgba(255,255,255,0.09)',
    },
    listContainer: {
        flex: 1,
        paddingHorizontal: 20,
        ...contentContainer,
    },
    accountItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: 10,
    },
    accountLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    accountName: {
        fontSize: 16,
        fontWeight: '600',
        color: c.textPrimary,
    },
    accountAmount: {
        fontSize: 16,
        fontWeight: '700',
        color: c.textPrimary,
    },
    footer: {
        ...contentContainer,
        padding: 20,
        paddingBottom: 36,
    },
    addButton: {
        backgroundColor: c.primary,
        borderRadius: 16,
        paddingVertical: 16,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
    },
    addButtonText: {
        color: c.onPrimary,
        fontSize: 18,
        fontWeight: '600',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
});
