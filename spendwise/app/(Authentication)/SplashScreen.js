import { StyleSheet, Text, View, Animated, Easing } from "react-native";
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from "react";
import { router } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import CustomeFonts from "../../constant/CustomeFonts";
import useAppTheme from "../../utils/useAppTheme";
import { USE_NATIVE_DRIVER } from "../../components/Motion";

const SplashScreen = () => {
    const { colors } = useAppTheme();
    const logoScale = useRef(new Animated.Value(0.6)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const textOpacity = useRef(new Animated.Value(0)).current;
    const textY = useRef(new Animated.Value(16)).current;
    const pulse = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.sequence([
            Animated.parallel([
                Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: USE_NATIVE_DRIVER }),
                Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: USE_NATIVE_DRIVER }),
            ]),
            Animated.parallel([
                Animated.timing(textOpacity, { toValue: 1, duration: 450, useNativeDriver: USE_NATIVE_DRIVER }),
                Animated.timing(textY, { toValue: 0, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
            ]),
        ]).start();

        Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: USE_NATIVE_DRIVER }),
                Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: USE_NATIVE_DRIVER }),
            ])
        ).start();

        const timeoutId = setTimeout(() => {
            router.replace('/OnboardingScreen');
        }, 2800);

        return () => clearTimeout(timeoutId);
    }, []);

    return (
        <LinearGradient
            colors={colors.gradient}
            style={styles.container}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
        >
            <StatusBar style="light" />
            <View style={[styles.blob, styles.blobTop]} />
            <View style={[styles.blob, styles.blobBottom]} />
            <View style={styles.content}>
                <Animated.View
                    style={[
                        styles.logoRing,
                        {
                            opacity: logoOpacity,
                            transform: [
                                { scale: logoScale },
                                { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
                            ],
                        },
                    ]}
                >
                    <View style={styles.logoCore}>
                        <FontAwesome name="pie-chart" size={40} color={colors.primary} />
                    </View>
                </Animated.View>
                <Animated.View style={{ opacity: textOpacity, transform: [{ translateY: textY }], alignItems: 'center' }}>
                    <Text style={styles.logo}>SpendWise</Text>
                    <Text style={styles.tagline}>Every cent, accounted for</Text>
                </Animated.View>
            </View>
        </LinearGradient>
    );
};

export default SplashScreen;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        overflow: 'hidden',
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    blob: {
        position: 'absolute',
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.08)',
    },
    blobTop: { width: 320, height: 320, top: -110, right: -120 },
    blobBottom: { width: 260, height: 260, bottom: -90, left: -100 },
    logoRing: {
        width: 112,
        height: 112,
        borderRadius: 36,
        backgroundColor: 'rgba(255,255,255,0.18)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    logoCore: {
        width: 84,
        height: 84,
        borderRadius: 28,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
    },
    logo: {
        fontSize: 42,
        color: '#FFFFFF',
        fontFamily: CustomeFonts.FunnelDisplay_Bold,
        letterSpacing: 0.5,
    },
    tagline: {
        marginTop: 6,
        fontSize: 15,
        color: 'rgba(255,255,255,0.8)',
        fontFamily: CustomeFonts.FunnelDisplay_Regular,
    },
});
