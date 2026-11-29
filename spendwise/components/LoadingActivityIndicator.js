import { StyleSheet, View, ActivityIndicator } from 'react-native';
import React from 'react';
import useAppTheme from '../utils/useAppTheme';

export default function LoadingActivityIndicator() {
    const { colors } = useAppTheme();
    return (
        <View style={[styles.loaderContainer, { backgroundColor: colors.background }]}>
            <ActivityIndicator size="large" color={colors.primary} />
        </View>
    );
}

const styles = StyleSheet.create({
    loaderContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
});
