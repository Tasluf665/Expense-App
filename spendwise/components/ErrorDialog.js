import React from 'react';
import { StyleSheet } from 'react-native';
import { Dialog, Portal, Text } from 'react-native-paper';
import useAppTheme from '../utils/useAppTheme';
import CommonButton from './CommonButton';

const ErrorDialog = ({ visible, onDismiss, title, message }) => {
    const { colors } = useAppTheme();
    return (
        <Portal>
            <Dialog visible={visible} onDismiss={onDismiss} style={[styles.dialog, { backgroundColor: colors.cardBackground }]}>
                <Dialog.Icon icon="alert-circle" size={52} color={colors.expense} />
                <Dialog.Title style={[styles.dialogTitle, { color: colors.textPrimary }]}>{title}</Dialog.Title>
                <Dialog.Content>
                    <Text style={[styles.dialogText, { color: colors.textSecondary }]}>{message}</Text>
                </Dialog.Content>
                <Dialog.Actions style={styles.actions}>
                    <CommonButton title="OK" onPress={onDismiss} backgroundColor={colors.expense} textColor={colors.onPrimary} style={styles.button} />
                </Dialog.Actions>
            </Dialog>
        </Portal>
    );
};

const styles = StyleSheet.create({
    dialog: { borderRadius: 24 },
    dialogTitle: { textAlign: 'center', fontSize: 20, fontWeight: '700' },
    dialogText: { textAlign: 'center', fontSize: 15, lineHeight: 22 },
    actions: { justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 20 },
    button: { flex: 1, minHeight: 48 },
});

export default ErrorDialog;
