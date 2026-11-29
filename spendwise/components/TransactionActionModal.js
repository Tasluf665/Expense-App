import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSelector } from 'react-redux';
import useAppTheme from '../utils/useAppTheme';
import { ScalePressable } from './Motion';
import BottomSheet from './BottomSheet';
import { ms } from '../utils/responsive';
import { withAlpha } from '../constant/Palettes';

// Options sheet shown when a transaction is tapped.
// `transaction` is optional; when given, a summary card is shown at the top.
const TransactionActionModal = ({ visible, onClose, onEdit, onDelete, transaction }) => {
    const { colors } = useAppTheme();
    const currencySymbol = useSelector((state) => state.currency.symbol);

    const type = transaction?.type;
    const typeColor = type === 'expense' ? colors.expense : type === 'income' ? colors.income : colors.transfer;
    const typeLabel = type === 'expense' ? 'Expense' : type === 'income' ? 'Income' : type === 'transfer' ? 'Transfer' : '';
    const rawAmount = transaction ? Math.abs(Number(transaction.displayAmount ?? transaction.amount) || 0) : 0;
    const sign = type === 'expense' ? '-' : type === 'income' ? '+' : '';

    return (
        <BottomSheet visible={visible} onClose={onClose}>
            {({ close }) => (
                <View>
                    {transaction ? (
                        <View style={[styles.summary, { backgroundColor: colors.inputBackground }]}>
                            <View style={[styles.summaryIcon, { backgroundColor: transaction.backgroundColor || colors.primaryLight }]}>
                                <FontAwesome name={transaction.icon || 'tag'} size={20} color={transaction.iconColor || colors.primary} />
                            </View>
                            <View style={styles.summaryText}>
                                <Text style={[styles.summaryTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                                    {transaction.title}
                                </Text>
                                <Text style={[styles.summarySub, { color: colors.textSecondary }]} numberOfLines={1}>
                                    {[typeLabel, transaction.time].filter(Boolean).join(' · ')}
                                </Text>
                            </View>
                            <Text
                                style={[styles.summaryAmount, { color: typeColor }]}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                            >
                                {sign}{currencySymbol}{rawAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </Text>
                        </View>
                    ) : (
                        <Text style={[styles.title, { color: colors.textPrimary }]}>Transaction options</Text>
                    )}

                    <View style={styles.actionsRow}>
                        <View style={styles.actionItem}>
                            <ScalePressable
                                style={[styles.actionCircle, { backgroundColor: colors.primaryLight, borderColor: withAlpha(colors.primary, 0.25) }]}
                                onPress={() => close(onEdit)}
                                scaleTo={0.9}
                                accessibilityRole="button"
                                accessibilityLabel="Edit transaction"
                            >
                                <FontAwesome name="pencil" size={24} color={colors.primary} />
                            </ScalePressable>
                            <Text style={[styles.actionText, { color: colors.textPrimary }]}>Edit</Text>
                        </View>

                        <View style={styles.actionItem}>
                            <ScalePressable
                                style={[styles.actionCircle, { backgroundColor: colors.expenseLight, borderColor: withAlpha(colors.expense, 0.25) }]}
                                onPress={onDelete}
                                scaleTo={0.9}
                                accessibilityRole="button"
                                accessibilityLabel="Delete transaction"
                            >
                                <FontAwesome name="trash-o" size={26} color={colors.expense} />
                            </ScalePressable>
                            <Text style={[styles.actionText, { color: colors.expense }]}>Delete</Text>
                        </View>
                    </View>

                    <ScalePressable
                        style={[styles.cancelButton, { borderColor: colors.border }]}
                        onPress={() => close()}
                    >
                        <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>Cancel</Text>
                    </ScalePressable>
                </View>
            )}
        </BottomSheet>
    );
};

const styles = StyleSheet.create({
    title: { fontSize: ms(18), fontWeight: '700', marginBottom: 16, textAlign: 'center' },
    summary: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 20, marginBottom: 16 },
    summaryIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    summaryText: { flex: 1, marginRight: 10 },
    summaryTitle: { fontSize: ms(16), fontWeight: '700', marginBottom: 2 },
    summarySub: { fontSize: ms(13) },
    summaryAmount: { fontSize: ms(18), fontWeight: '800', maxWidth: '40%' },
    actionsRow: { flexDirection: 'row', justifyContent: 'center', gap: 56, paddingVertical: 8, marginBottom: 18 },
    actionItem: { alignItems: 'center' },
    actionCircle: {
        width: 68,
        height: 68,
        borderRadius: 34,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    actionText: { fontSize: ms(14), fontWeight: '600' },
    cancelButton: { paddingVertical: 15, borderRadius: 18, borderWidth: 1, alignItems: 'center' },
    cancelButtonText: { fontSize: ms(16), fontWeight: '600' },
});

export default TransactionActionModal;
