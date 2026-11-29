import React, { useState } from 'react';
import { StyleSheet, View, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomeFonts from '../constant/CustomeFonts';
import useAppTheme from '../utils/useAppTheme';

export default function CustomInput({
    placeholder,
    value,
    onChangeText,
    keyboardType = 'default',
    autoCapitalize = 'none',
    icon,
    style,
    ...props
}) {
    const { colors } = useAppTheme();
    const [focused, setFocused] = useState(false);

    return (
        <View
            style={[
                styles.inputContainer,
                {
                    backgroundColor: colors.cardBackground,
                    borderColor: focused ? colors.primary : colors.border,
                },
                focused && { shadowColor: colors.primary, ...styles.focusShadow },
            ]}
        >
            {icon && <Ionicons name={icon} size={20} color={focused ? colors.primary : colors.textMuted} style={styles.icon} />}
            <TextInput
                style={[styles.input, { color: colors.textPrimary }, style]}
                placeholder={placeholder}
                placeholderTextColor={colors.textMuted}
                value={value}
                onChangeText={onChangeText}
                keyboardType={keyboardType}
                autoCapitalize={autoCapitalize}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                {...props}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 58,
        borderWidth: 1.5,
        borderRadius: 16,
        paddingHorizontal: 18,
        marginBottom: 16,
    },
    focusShadow: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 10,
        elevation: 2,
    },
    icon: {
        marginRight: 12,
    },
    input: {
        flex: 1,
        height: '100%',
        fontSize: 16,
        fontFamily: CustomeFonts.FunnelDisplay_Regular,
        outlineStyle: 'none',
    },
});
