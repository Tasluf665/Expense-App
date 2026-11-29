// Lightweight animation helpers built on React Native's Animated API.
// No native dependencies, so they work in Expo Go, dev builds and on web.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text } from 'react-native';

export const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Fades + slides its children in when mounted. Use `delay` to stagger lists.
export function FadeInView({ children, delay = 0, duration = 420, from = 14, style, ...rest }) {
    const progress = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(progress, {
            toValue: 1,
            duration,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
        }).start();
    }, []);

    return (
        <Animated.View
            style={[
                style,
                {
                    opacity: progress,
                    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
                },
            ]}
            {...rest}
        >
            {children}
        </Animated.View>
    );
}

// Pressable that springs down slightly while pressed. Drop-in for TouchableOpacity.
// Layout styles (flex, width, margins, positioning) go on the outer Pressable so the
// component sizes exactly like a plain View would; visual styles go on the animated inner view.
const OUTER_KEYS = [
    'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'width', 'minWidth', 'maxWidth', 'height', 'minHeight', 'alignSelf',
    'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
    'position', 'top', 'left', 'right', 'bottom', 'zIndex',
];

export function ScalePressable({ children, style, onPress, disabled, scaleTo = 0.96, activeOpacity = 0.9, ...rest }) {
    const scale = useRef(new Animated.Value(1)).current;
    const opacity = useRef(new Animated.Value(1)).current;

    const animate = (toScale, toOpacity) => {
        Animated.parallel([
            Animated.spring(scale, { toValue: toScale, useNativeDriver: USE_NATIVE_DRIVER, speed: 40, bounciness: 6 }),
            Animated.timing(opacity, { toValue: toOpacity, duration: 120, useNativeDriver: USE_NATIVE_DRIVER }),
        ]).start();
    };

    const flat = StyleSheet.flatten(style) || {};
    const outer = {};
    const inner = {};
    Object.keys(flat).forEach((k) => {
        if (OUTER_KEYS.includes(k)) outer[k] = flat[k];
        else inner[k] = flat[k];
    });
    if (outer.height !== undefined || outer.minHeight !== undefined) inner.flexGrow = 1;

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            onPressIn={() => animate(scaleTo, activeOpacity)}
            onPressOut={() => animate(1, 1)}
            style={outer}
            {...rest}
        >
            <Animated.View style={[inner, { transform: [{ scale }], opacity }]}>{children}</Animated.View>
        </Pressable>
    );
}

// Text that counts up to `value` (e.g. the home balance).
export function CountUpText({ value = 0, prefix = '', decimals = 2, duration = 700, style, ...rest }) {
    const anim = useRef(new Animated.Value(0)).current;
    const [display, setDisplay] = useState(0);
    const last = useRef(0);

    useEffect(() => {
        anim.setValue(last.current);
        const id = anim.addListener(({ value: v }) => setDisplay(v));
        Animated.timing(anim, {
            toValue: Number(value) || 0,
            duration,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start(() => { last.current = Number(value) || 0; });
        return () => anim.removeListener(id);
    }, [value]);

    const formatted = Number(display).toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
    return <Text style={style} {...rest}>{prefix}{formatted}</Text>;
}

// Animated width bar (progress bars in reports).
export function GrowBar({ percent = 0, color, style, delay = 0 }) {
    const w = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(w, {
            toValue: Math.max(0, Math.min(100, percent)),
            duration: 700,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();
    }, [percent]);
    return (
        <Animated.View
            style={[style, { backgroundColor: color, width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]}
        />
    );
}

// Delay helper for staggered list rows (caps so long lists don't wait forever).
export const stagger = (index, step = 45, max = 450) => Math.min(index * step, max);
