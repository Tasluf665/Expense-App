// Web version of DatePickerField: uses the browser's built-in date input.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { format } from 'date-fns';
import useAppTheme from '../utils/useAppTheme';

export default function DatePickerField({ value, onChange, style }) {
    const { colors } = useAppTheme();
    return (
        <View style={[styles.field, { backgroundColor: colors.inputBackground, borderColor: colors.border }, style]}>
            <FontAwesome name="calendar" size={16} color={colors.primary} style={{ marginRight: 12 }} />
            <input
                type="date"
                value={format(value, 'yyyy-MM-dd')}
                onChange={(e) => {
                    if (!e.target.value) return;
                    const [y, m, d] = e.target.value.split('-').map(Number);
                    const next = new Date(value);
                    next.setFullYear(y, m - 1, d);
                    onChange(next);
                }}
                style={{
                    flex: 1,
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    fontSize: 16,
                    fontWeight: 500,
                    color: colors.textPrimary,
                    colorScheme: colors.isDark ? 'dark' : 'light',
                    fontFamily: 'FunnelDisplay_Medium, system-ui, -apple-system, Roboto, sans-serif',
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    field: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderRadius: 16,
        marginBottom: 16,
    },
});
