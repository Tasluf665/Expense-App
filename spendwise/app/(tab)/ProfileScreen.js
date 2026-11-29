import React, { useState, useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { supabase } from '../../lib/supabase';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { logoutUser } from '../../utils/authSlice';
import { confirmAction, showMessage } from '../../utils/dialogs';
import { FadeInView, ScalePressable } from '../../components/Motion';

export default function ProfileScreen() {
    const router = useRouter();
    const dispatch = useDispatch();
    const [user, setUser] = useState(null);
    const storedUser = useSelector((state) => state.auth.user);
    const { colors } = useAppTheme();

    useFocusEffect(
        useCallback(() => {
            fetchUser();
        }, [])
    );

    const fetchUser = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            setUser(user);
        } catch (error) {
            console.error('Error fetching user:', error);
        }
    };

    const handleLogout = () => {
        confirmAction({
            title: "Logout",
            message: "Are you sure you want to logout?",
            confirmText: "Logout",
            destructive: true,
            onConfirm: async () => {
                try {
                    await dispatch(logoutUser()).unwrap();
                    router.replace('/(Authentication)/LoginScreen');
                } catch (error) {
                    console.error("Error logging out:", error);
                    showMessage("Error", "Failed to logout");
                }
            }
        });
    };

    const displayName =
        user?.user_metadata?.username ||
        storedUser?.username ||
        user?.email?.split('@')[0] ||
        'SpendWise user';
    const email = user?.email || storedUser?.email || '';

    const renderMenuItem = (icon, title, subtitle, onPress, isDestructive = false, index = 0) => (
        <FadeInView delay={120 + index * 60}>
            <ScalePressable
                style={[styles.menuItem, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                onPress={onPress}
                scaleTo={0.98}
            >
                <View style={[styles.menuIconContainer, { backgroundColor: isDestructive ? colors.expenseLight : colors.primaryLight }]}>
                    <FontAwesome name={icon} size={20} color={isDestructive ? colors.expense : colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.menuText, { color: isDestructive ? colors.expense : colors.textPrimary }]}>{title}</Text>
                    {subtitle ? <Text style={[styles.menuSub, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
                </View>
                {!isDestructive && <FontAwesome name="angle-right" size={20} color={colors.textMuted} />}
            </ScalePressable>
        </FadeInView>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <FadeInView>
                <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
                    <View style={styles.headerBlob} />
                    <View style={styles.avatar}>
                        <Text style={[styles.avatarText, { color: colors.primary }]}>{displayName.charAt(0).toUpperCase()}</Text>
                    </View>
                    <Text style={styles.userName}>{displayName}</Text>
                    {email ? <Text style={styles.userEmail}>{email}</Text> : null}
                </LinearGradient>
            </FadeInView>

            <View style={styles.menuContainer}>
                {renderMenuItem("credit-card", "Accounts", "Wallets and balances", () => router.push('/(Common)/AccountScreen'), false, 0)}
                {renderMenuItem("handshake-o", "Loans", "Money you lent or borrowed", () => router.push('/(Common)/LoansScreen'), false, 1)}
                {renderMenuItem("file-pdf-o", "Statements", "Download PDF statements", () => router.push('/(Common)/StatementScreen'), false, 2)}
                {renderMenuItem("cog", "Settings", "Theme, currency, categories", () => router.push('/(Common)/SettingsScreen'), false, 3)}
                {renderMenuItem("sign-out", "Logout", null, handleLogout, true, 4)}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingTop: headerTop(26),
        paddingBottom: 32,
        alignItems: 'center',
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        overflow: 'hidden',
    },
    headerBlob: {
        position: 'absolute',
        width: 240,
        height: 240,
        borderRadius: 120,
        backgroundColor: 'rgba(255,255,255,0.08)',
        top: -90,
        right: -70,
    },
    avatar: {
        width: 84,
        height: 84,
        borderRadius: 28,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
        borderWidth: 4,
        borderColor: 'rgba(255,255,255,0.35)',
    },
    avatarText: { fontSize: 32, fontWeight: '800' },
    userName: { fontSize: 22, fontWeight: '700', color: '#FFFFFF' },
    userEmail: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
    menuContainer: { paddingHorizontal: 20, paddingTop: 24, gap: 12, ...contentContainer },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
    },
    menuIconContainer: {
        width: 46,
        height: 46,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },
    menuText: { fontSize: 16, fontWeight: '600' },
    menuSub: { fontSize: 13, marginTop: 2 },
});
