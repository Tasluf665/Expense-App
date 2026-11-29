import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { headerTop } from "../utils/responsive";
import CustomeFonts from '../constant/CustomeFonts';
import useAppTheme from '../utils/useAppTheme';

export default function CustomeTitle({ title, goBack }) {
    const { colors } = useAppTheme();
    return (
        <View style={styles.header}>
            <TouchableOpacity onPress={goBack} style={[styles.backButton, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{title}</Text>
            <View style={styles.placeholder} />
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: headerTop(4),
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontFamily: CustomeFonts.FunnelDisplay_SemiBold,
    },
    placeholder: {
        width: 44,
    },
});
