import { Alert, Platform } from 'react-native';

// Alert.alert with buttons is a no-op on web, so these helpers fall back to the
// browser dialogs there. On Android/iOS they behave exactly like Alert.alert.

export const confirmAction = ({ title, message, confirmText = 'OK', destructive = false, onConfirm }) => {
    if (Platform.OS === 'web') {
        // eslint-disable-next-line no-alert
        if (window.confirm(`${title}\n\n${message}`)) onConfirm && onConfirm();
        return;
    }
    Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
    ]);
};

export const showMessage = (title, message) => {
    if (Platform.OS === 'web') {
        // eslint-disable-next-line no-alert
        window.alert(message ? `${title}\n\n${message}` : title);
        return;
    }
    Alert.alert(title, message);
};

// Drop-in replacement for Alert.alert(title, message, buttons) that also works on web.
export const AppAlert = {
    alert: (title, message, buttons) => {
        if (Platform.OS !== 'web') {
            Alert.alert(title, message, buttons);
            return;
        }
        const actions = (buttons || []).filter((b) => b.style !== 'cancel');
        const text = message ? `${title}\n\n${message}` : title;
        if (buttons && buttons.some((b) => b.style === 'cancel') && actions.length) {
            // eslint-disable-next-line no-alert
            if (window.confirm(text)) actions[actions.length - 1].onPress && actions[actions.length - 1].onPress();
            return;
        }
        // eslint-disable-next-line no-alert
        window.alert(text);
        actions[0] && actions[0].onPress && actions[0].onPress();
    },
};
