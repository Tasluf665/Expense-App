import { View, TouchableOpacity, StyleSheet, Platform, Text, Animated, Easing, Pressable } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Tabs, useRouter } from 'expo-router';
import { useState, useRef, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import useAppTheme from '../../utils/useAppTheme';
import { USE_NATIVE_DRIVER } from '../../components/Motion';

export default () => {
    const [isExpanded, setIsExpanded] = useState(false);
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const { colors } = useAppTheme();
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.spring(anim, {
            toValue: isExpanded ? 1 : 0,
            friction: 7,
            tension: 70,
            useNativeDriver: USE_NATIVE_DRIVER,
        }).start();
    }, [isExpanded]);

    const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '135deg'] });

    // Each action button flies up from the FAB with a small stagger
    const actionStyle = (index) => {
        const start = index * 0.12;
        const p = anim.interpolate({ inputRange: [0, start, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
        return {
            opacity: p,
            transform: [
                { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [40 + index * 20, 0] }) },
                { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
            ],
        };
    };

    const handleAddPress = () => {
        setIsExpanded(!isExpanded);
    };

    const handleTransferPress = () => {
        setIsExpanded(false);
        router.push('/(Common)/TransferScreen');
    };

    const handleExpensePress = () => {
        setIsExpanded(false);
        router.push('/(Common)/ExpenseScreen');
    };

    const handleLoanPress = () => {
        setIsExpanded(false);
        router.push('/(Common)/LoanFormScreen');
    };

    const handleIncomePress = () => {
        setIsExpanded(false);
        router.push('/(Common)/IncomeScreen');
    };

    return (
        <>
            <Tabs
                screenOptions={{
                    tabBarActiveTintColor: colors.primary,
                    tabBarInactiveTintColor: colors.textSecondary,
                    tabBarShowLabel: true,
                    tabBarStyle: {
                        ...styles.tabBar,
                        height: 72 + insets.bottom,
                        paddingBottom: insets.bottom + 8,
                        backgroundColor: colors.cardBackground,
                        shadowColor: colors.shadow,
                    },
                    tabBarLabelStyle: styles.tabLabel,
                }}
            >
                <Tabs.Screen
                    name="HomeScreen"
                    options={{
                        title: "Home",
                        headerShown: false,
                        tabBarIcon: ({ color }) => (
                            <FontAwesome size={24} name="home" color={color} />
                        ),
                    }}
                />
                <Tabs.Screen
                    name="TransactionScreen"
                    options={{
                        title: "Activity",
                        headerShown: false,
                        tabBarIcon: ({ color }) => (
                            <FontAwesome size={24} name="exchange" color={color} />
                        ),
                    }}
                />
                {/* Center Floating Button */}
                <Tabs.Screen
                    name="AddScreen"
                    options={{
                        title: "",
                        headerShown: false,
                        tabBarLabel: () => null,
                        // Custom button: opens the quick-add menu and never navigates
                        tabBarButton: () => (
                            <View style={styles.fabSlot} pointerEvents="box-none">
                                <View style={styles.floatingButtonContainer}>
                                    <Pressable
                                        style={[styles.floatingButton, { borderColor: colors.background, shadowColor: colors.primary }]}
                                        onPress={handleAddPress}
                                        accessibilityRole="button"
                                        accessibilityLabel="Add transaction"
                                    >
                                        <LinearGradient
                                            colors={[colors.primaryDark, colors.primary]}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                            style={styles.fabGradient}
                                        >
                                            <Animated.View style={{ transform: [{ rotate }] }}>
                                                <FontAwesome name="plus" size={26} color={colors.onPrimary} />
                                            </Animated.View>
                                        </LinearGradient>
                                    </Pressable>
                                </View>
                            </View>
                        ),
                    }}
                    listeners={{
                        tabPress: (e) => {
                            e.preventDefault();
                        },
                    }}
                />
                <Tabs.Screen
                    name="ExportScreen"
                    options={{
                        title: "Reports",
                        headerShown: false,
                        tabBarIcon: ({ color }) => (
                            <FontAwesome size={24} name="pie-chart" color={color} />
                        ),
                    }}
                />
                <Tabs.Screen
                    name="ProfileScreen"
                    options={{
                        title: "Profile",
                        headerShown: false,
                        tabBarIcon: ({ color }) => (
                            <FontAwesome size={24} name="user" color={color} />
                        ),
                    }}
                />
            </Tabs>

            {/* Overlay when expanded */}
            <Animated.View
                pointerEvents={isExpanded ? 'auto' : 'none'}
                style={[styles.overlay, { backgroundColor: colors.overlay, opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
            >
                <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setIsExpanded(false)} activeOpacity={1} />
            </Animated.View>

            {/* Floating Action Buttons - Transfer, Income, Expense */}
            <View pointerEvents={isExpanded ? 'box-none' : 'none'} style={[styles.expandedButtonsContainer, { bottom: 100 + insets.bottom }]}>
                {[
                    { label: 'Loan', icon: 'handshake-o', color: colors.primaryDark, onPress: handleLoanPress },
                    { label: 'Transfer', icon: 'exchange', color: colors.transfer, onPress: handleTransferPress },
                    { label: 'Income', icon: 'arrow-down', color: colors.income, onPress: handleIncomePress },
                    { label: 'Expense', icon: 'arrow-up', color: colors.expense, onPress: handleExpensePress },
                ].map((item, i, arr) => (
                    <Animated.View key={item.label} style={actionStyle(arr.length - 1 - i)}>
                        <TouchableOpacity
                            style={[styles.expandedButton, { backgroundColor: item.color, shadowColor: item.color }]}
                            onPress={item.onPress}
                            activeOpacity={0.85}
                        >
                            <View style={styles.expandedIcon}>
                                <FontAwesome name={item.icon} size={16} color="#FFFFFF" />
                            </View>
                            <Text style={styles.expandedButtonLabel}>{item.label}</Text>
                        </TouchableOpacity>
                    </Animated.View>
                ))}
            </View>
        </>
    );
};

const styles = StyleSheet.create({
    tabBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        elevation: 12,
        borderTopWidth: 0,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        height: 70,
        paddingTop: 8,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: -2,
        },
        shadowOpacity: 0.08,
        shadowRadius: 16,
    },
    tabLabel: {
        fontSize: 11,
        fontWeight: '600',
        marginTop: 2,
    },
    fabSlot: {
        flex: 1,
        alignItems: 'center',
    },
    floatingButtonContainer: {
        position: 'absolute',
        top: -26,
        alignItems: 'center',
        justifyContent: 'center',
    },
    floatingButton: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        shadowOffset: {
            width: 0,
            height: 8,
        },
        shadowOpacity: 0.35,
        shadowRadius: 14,
        elevation: 10,
        borderWidth: 5,
        overflow: 'hidden',
    },
    fabGradient: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    expandedButtonsContainer: {
        position: 'absolute',
        bottom: 100,
        left: 0,
        right: 0,
        alignItems: 'center',
        gap: 12,
        zIndex: 1000,
    },
    expandedButton: {
        flexDirection: 'row',
        width: 150,
        height: 52,
        borderRadius: 26,
        paddingHorizontal: 8,
        justifyContent: 'flex-start',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    expandedIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.22)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    expandedButtonLabel: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
        marginLeft: 4,
    },
    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
    },
});
