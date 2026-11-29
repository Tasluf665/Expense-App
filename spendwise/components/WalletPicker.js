import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSelector } from 'react-redux';
import useAppTheme from '../utils/useAppTheme';
import { withAlpha } from '../constant/Palettes';
import { supabase } from '../lib/supabase';
import BottomSheet from './BottomSheet';

// Field that opens a sheet to choose one of the user's wallets.
// Calls onChange(wallet) with the full wallet row; `wallets` can be passed in or loaded here.
export default function WalletPicker({ value, onChange, label = 'Wallet', wallets: walletsProp, placeholder = 'Choose a wallet', style, disabled }) {
    const { colors } = useAppTheme();
    const currencySymbol = useSelector((state) => state.currency.symbol);
    const [open, setOpen] = useState(false);
    const [wallets, setWallets] = useState(walletsProp || []);

    useEffect(() => {
        if (walletsProp) { setWallets(walletsProp); return; }
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data } = await supabase.from('wallets').select('*').eq('user_id', user.id).order('created_at');
            setWallets(data || []);
        })();
    }, [walletsProp]);

    const selected = wallets.find((w) => w.id === (value?.id || value));
    const fmt = (n) => `${currencySymbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

    return (
        <>
            {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
            <TouchableOpacity
                activeOpacity={0.8}
                disabled={disabled}
                onPress={() => setOpen(true)}
                style={[styles.field, { backgroundColor: colors.inputBackground, borderColor: colors.border, opacity: disabled ? 0.6 : 1 }, style]}
            >
                {selected ? (
                    <>
                        <View style={[styles.icon, { backgroundColor: withAlpha(selected.color || colors.primary, 0.14) }]}>
                            <FontAwesome name={selected.icon || 'bank'} size={14} color={selected.color || colors.primary} />
                        </View>
                        <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>{selected.name}</Text>
                        <Text style={[styles.balance, { color: colors.textSecondary }]}>{fmt(selected.amount)}</Text>
                    </>
                ) : (
                    <Text style={[styles.value, { color: colors.textMuted }]}>{placeholder}</Text>
                )}
                {!disabled && <FontAwesome name="chevron-down" size={13} color={colors.textMuted} style={{ marginLeft: 8 }} />}
            </TouchableOpacity>

            <BottomSheet visible={open} onClose={() => setOpen(false)}>
                <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>Choose wallet</Text>
                <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                    {wallets.length === 0 && (
                        <Text style={[styles.empty, { color: colors.textSecondary }]}>No wallets yet. Add one under Profile → Accounts.</Text>
                    )}
                    {wallets.map((w) => {
                        const active = selected?.id === w.id;
                        return (
                            <TouchableOpacity
                                key={w.id}
                                style={[styles.row, { backgroundColor: active ? colors.primaryLight : 'transparent' }]}
                                onPress={() => { onChange && onChange(w); setOpen(false); }}
                                activeOpacity={0.7}
                            >
                                <View style={[styles.icon, { backgroundColor: withAlpha(w.color || colors.primary, 0.14) }]}>
                                    <FontAwesome name={w.icon || 'bank'} size={14} color={w.color || colors.primary} />
                                </View>
                                <Text style={[styles.value, { color: colors.textPrimary }]} numberOfLines={1}>{w.name}</Text>
                                <Text style={[styles.balance, { color: colors.textSecondary }]}>{fmt(w.amount)}</Text>
                                {active && <FontAwesome name="check" size={14} color={colors.primary} style={{ marginLeft: 10 }} />}
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </BottomSheet>
        </>
    );
}

const styles = StyleSheet.create({
    label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 2 },
    field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16, minHeight: 54 },
    icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    value: { flex: 1, fontSize: 16, fontWeight: '500' },
    balance: { fontSize: 14, fontWeight: '600' },
    sheetTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, textAlign: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderRadius: 14, marginBottom: 4 },
    empty: { textAlign: 'center', paddingVertical: 20 },
});
