// Date field: a tappable row that opens the native date picker (Android/iOS).
// On web, Metro uses DatePickerField.web.js instead.
import React, { useState } from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { format } from 'date-fns';
import useAppTheme from '../utils/useAppTheme';

export default function DatePickerField({ value, onChange, style }) {
    const { colors } = useAppTheme();
    const [show, setShow] = useState(false);
    return (
        <>
            <TouchableOpacity
                style={[styles.field, { backgroundColor: colors.inputBackground, borderColor: colors.border }, style]}
                onPress={() => setShow(true)}
                activeOpacity={0.8}
            >
                <FontAwesome name="calendar" size={16} color={colors.primary} style={{ marginRight: 12 }} />
                <Text style={[styles.text, { color: colors.textPrimary }]}>{format(value, 'dd MMM yyyy')}</Text>
                <FontAwesome name="chevron-down" size={14} color={colors.textMuted} />
            </TouchableOpacity>
            {show && (
                <DateTimePicker
                    value={value}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                        setShow(false);
                        if (selectedDate) onChange(selectedDate);
                    }}
                />
            )}
        </>
    );
}

const styles = StyleSheet.create({
    field: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderRadius: 16,
        marginBottom: 16,
    },
    text: { flex: 1, fontSize: 16, fontWeight: '500' },
});
