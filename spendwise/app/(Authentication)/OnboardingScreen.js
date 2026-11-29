
import { useState, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View, Animated } from 'react-native';
import PagerView from '../../components/Pager';
import { router } from 'expo-router';

import { supabase } from '../../lib/supabase';
import { OnboardingData } from '../../constant/AppData.js'
import useAppTheme from '../../utils/useAppTheme';
import { FadeInView } from '../../components/Motion';
import CommonButton from '../../components/CommonButton.js';
import LoadingActivityIndicator from '../../components/LoadingActivityIndicator';
import CustomeFonts from '../../constant/CustomeFonts.js';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";


export default function OnboardingScreen() {
    const [currentPage, setCurrentPage] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const { colors } = useAppTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);

    useEffect(() => {
        checkSession();
    }, []);

    const checkSession = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                router.replace('/HomeScreen');
            }
        } catch (error) {
            console.error('Error checking session:', error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handlePageChange = (e) => {
        setCurrentPage(e.nativeEvent.position);
    };

    const handleSignUp = () => {
        router.push('/SignUpScreen');
    };

    const handleLogin = () => {
        router.push('/LoginScreen');
    };

    if (isLoading) {
        return (
            <LoadingActivityIndicator />
        );
    }

    return (
        <View style={styles.container}>
            {/* PagerView contains only scrollable content */}
            <PagerView
                style={styles.pagerView}
                initialPage={0}
                onPageSelected={handlePageChange}
            >
                {OnboardingData.map((item) => {
                    const ImageComponent = item.image;
                    return (
                        <View key={item.id} style={styles.scrollableContent}>
                            <View style={styles.imageContainer}>
                                <View style={styles.imageHalo} />
                                <View style={{ zIndex: 1 }}>
                                    <ImageComponent width={250} height={250} />
                                </View>
                            </View>

                            <View style={styles.content}>
                                <Text style={styles.title}>{item.title}</Text>
                                <Text style={styles.description}>{item.description}</Text>
                            </View>
                        </View>
                    );
                })}
            </PagerView>

            {/* Fixed bottom section */}
            <View style={styles.fixedBottomSection}>
                <View style={styles.dotsContainer}>
                    {OnboardingData.map((_, index) => (
                        <Dot key={index} active={index === currentPage} colors={colors} />
                    ))}
                </View>

                <CommonButton
                    title="Sign Up"
                    onPress={handleSignUp}
                    style={{ marginBottom: 12 }}
                />
                <CommonButton
                    title="Login"
                    onPress={handleLogin}
                    variant="secondary"
                    style={{ marginBottom: 12 }}
                />

            </View>
        </View>
    );
}

function Dot({ active, colors }) {
    const w = useRef(new Animated.Value(active ? 28 : 8)).current;
    useEffect(() => {
        Animated.spring(w, { toValue: active ? 28 : 8, useNativeDriver: false, friction: 7 }).start();
    }, [active]);
    return (
        <Animated.View
            style={{
                width: w,
                height: 8,
                borderRadius: 4,
                marginHorizontal: 4,
                backgroundColor: active ? colors.primary : colors.border,
            }}
        />
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: c.background,
    },
    pagerView: {
        flex: 1,
    },
    scrollableContent: {
        flex: 1,
        backgroundColor: c.background,
        paddingHorizontal: wp(4),
        paddingTop: hp(6),
        justifyContent: 'flex-start',
    },
    imageHalo: {
        position: 'absolute',
        width: 260,
        height: 260,
        borderRadius: 130,
        backgroundColor: c.primaryLight,
        opacity: 0.55,
        zIndex: 0,
    },
    imageContainer: {
        height: hp(40),
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: hp(3),
    },
    content: {
        paddingHorizontal: 10,
    },
    title: {
        fontSize: 28,
        color: c.textPrimary,
        marginBottom: hp(2),
        lineHeight: 34,
        fontFamily: CustomeFonts.FunnelDisplay_SemiBold
    },
    description: {
        fontSize: 14,
        color: c.textSecondary,
        lineHeight: 20,
        fontFamily: CustomeFonts.FunnelDisplay_Regular
    },
    fixedBottomSection: {
        backgroundColor: c.cardBackground,
        paddingHorizontal: wp(6),
        paddingVertical: hp(3),
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
    },
    dotsContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: c.border,
        marginHorizontal: 4,
    },
    activeDot: {
        width: 30,
        height: 8,
        backgroundColor: c.primary,
        borderRadius: 4,
    },

});

