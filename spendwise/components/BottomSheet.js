// Smooth bottom sheet: fading backdrop, spring-in panel, drag-down-to-close.
// Built on Animated + PanResponder only (no native modules), so it works in Expo Go,
// dev builds and on web.
import React, { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import {
    Animated,
    Easing,
    Modal,
    PanResponder,
    Pressable,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useAppTheme from '../utils/useAppTheme';
import { USE_NATIVE_DRIVER } from './Motion';

const BottomSheet = forwardRef(function BottomSheet({ visible, onClose, children, maxWidth = 560 }, ref) {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();
    const { height: screenH } = useWindowDimensions();

    const [mounted, setMounted] = useState(visible);
    const backdrop = useRef(new Animated.Value(0)).current;
    const translateY = useRef(new Animated.Value(screenH)).current;
    const closing = useRef(false);
    const afterClose = useRef(null);

    const animateIn = () => {
        closing.current = false;
        translateY.setValue(screenH * 0.6);
        backdrop.setValue(0);
        Animated.parallel([
            Animated.timing(backdrop, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.spring(translateY, { toValue: 0, damping: 22, stiffness: 220, mass: 0.9, useNativeDriver: USE_NATIVE_DRIVER }),
        ]).start();
    };

    const animateOut = (cb) => {
        if (closing.current) return;
        closing.current = true;
        Animated.parallel([
            Animated.timing(backdrop, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
            Animated.timing(translateY, { toValue: screenH * 0.6, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
        ]).start(() => {
            setMounted(false);
            cb && cb();
            if (afterClose.current) {
                const fn = afterClose.current;
                afterClose.current = null;
                fn();
            }
        });
    };

    // React to the parent's `visible` prop
    useEffect(() => {
        if (visible) {
            setMounted(true);
        } else if (mounted) {
            animateOut();
        }
    }, [visible]);

    useEffect(() => {
        if (mounted && visible) animateIn();
    }, [mounted]);

    // Parent can close with animation and then run something (e.g. navigate to Edit)
    useImperativeHandle(ref, () => ({
        close: (cb) => animateOut(() => { onClose && onClose(); cb && cb(); }),
    }));

    const requestClose = () => animateOut(() => onClose && onClose());

    const pan = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
            onPanResponderMove: (_, g) => {
                translateY.setValue(Math.max(0, g.dy));
                backdrop.setValue(Math.max(0, 1 - g.dy / 400));
            },
            onPanResponderRelease: (_, g) => {
                if (g.dy > 110 || g.vy > 0.9) {
                    requestCloseRef.current();
                } else {
                    Animated.parallel([
                        Animated.spring(translateY, { toValue: 0, damping: 20, stiffness: 240, useNativeDriver: USE_NATIVE_DRIVER }),
                        Animated.timing(backdrop, { toValue: 1, duration: 150, useNativeDriver: USE_NATIVE_DRIVER }),
                    ]).start();
                }
            },
        })
    ).current;
    const requestCloseRef = useRef(requestClose);
    requestCloseRef.current = requestClose;

    if (!mounted) return null;

    return (
        <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={requestClose}>
            <View style={styles.root}>
                <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: backdrop }]}>
                    <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} accessibilityLabel="Close" />
                </Animated.View>

                <Animated.View
                    {...pan.panHandlers}
                    style={[
                        styles.sheet,
                        {
                            maxWidth,
                            maxHeight: screenH * 0.92,
                            backgroundColor: colors.cardBackground,
                            paddingBottom: Math.max(insets.bottom, 16) + 8,
                            shadowColor: colors.shadow,
                            transform: [{ translateY }],
                        },
                    ]}
                >
                    <View style={styles.handleArea}>
                        <View style={[styles.handleBar, { backgroundColor: colors.border }]} />
                    </View>
                    {typeof children === 'function' ? children({ close: (cb) => animateOut(() => { onClose && onClose(); cb && cb(); }) }) : children}
                </Animated.View>
            </View>
        </Modal>
    );
});

const styles = StyleSheet.create({
    root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
    sheet: {
        width: '100%',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        paddingHorizontal: 20,
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.12,
        shadowRadius: 20,
        elevation: 24,
        userSelect: 'none',
    },
    handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 14 },
    handleBar: { width: 44, height: 5, borderRadius: 3 },
});

export default BottomSheet;
