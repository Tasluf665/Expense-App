import React, { useState } from 'react';
import { StyleSheet, View, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomeFonts from '../constant/CustomeFonts';
import useAppTheme from '../utils/useAppTheme';

export default function PasswordInput({
    placeholder = 'Password',
    value,
    onChangeText,
    icon = 'lock-closed-outline',
    style,
    ...props
}) {
    const { colors } = useAppTheme();
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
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
                secureTextEntry={!isPasswordVisible}
                autoCapitalize="none"
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                {...props}
            />
            <TouchableOpacity style={styles.eyeIcon} onPress={() => setIsPasswordVisible(!isPasswordVisible)}>
                <Ionicons
                    name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color={colors.textMuted}
                />
            </TouchableOpacity>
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
        paddingLeft: 18,
        paddingRight: 8,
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
    eyeIcon: {
        padding: 10,
    },
});
