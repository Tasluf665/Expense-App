import React from 'react';
import { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useDispatch, useSelector } from "react-redux";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import CommonButton from '../../components/CommonButton';
import CustomInput from '../../components/CustomInput';
import PasswordInput from '../../components/PasswordInput';
import CustomeFonts from '../../constant/CustomeFonts';
import CustomeTitle from '../../components/CustomeTitle';
import LoadingActivityIndicator from '../../components/LoadingActivityIndicator';
import ErrorDialog from '../../components/ErrorDialog';
import { getErrorMessage } from '../../constant/HelperFun';

import { loginUser, resetError } from "../../utils/authSlice";
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { FadeInView } from '../../components/Motion';

export default function LoginScreen() {
    const { colors } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);
    const dispatch = useDispatch();
    const { loading, loginError } = useSelector((state) => state.auth);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const [errorDialogVisible, setErrorDialogVisible] = useState(false);

    const hideErrorDialog = () => {
        setErrorDialogVisible(false);
    };

    const handleLogin = async () => {
        if (!email || !password) {
            setErrorDialogVisible(true);
            return;
        }

        dispatch(loginUser({ email, password }))
            .unwrap()
            .then(() => {
                router.replace('/HomeScreen');
            })
            .catch((err) => {
                console.log('Login error:', err);
            });
    };

    const handleForgotPassword = () => {
        router.push('/ForgotPasswordScreen');
    };

    const handleSignUp = () => {
        router.push('/SignUpScreen');
    };

    const goBack = () => {
        router.back();
    };

    useEffect(() => {
        if (loginError) {
            setTimeout(() => {
                dispatch(resetError());
            }, 3000);
        }
    }, [loginError, dispatch]);



    if (loading) {
        return (
            <LoadingActivityIndicator />
        )
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <CustomeTitle title="Login" goBack={goBack} />

                {/* Form */}
                <View style={styles.form}>
                    <FadeInView>
                        <Text style={styles.welcomeTitle}>Welcome back 👋</Text>
                        <Text style={styles.welcomeSubtitle}>Log in to keep track of every cent.</Text>
                    </FadeInView>
                    {/* Email Input */}
                    <CustomInput
                        placeholder="Email"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        icon="mail-outline"
                    />

                    {/* Password Input */}
                    <PasswordInput
                        placeholder="Password"
                        value={password}
                        onChangeText={setPassword}
                    />

                    {/* Error Message */}
                    {loginError && (
                        <Text style={styles.errorText}>
                            {getErrorMessage(loginError)}
                        </Text>
                    )}

                    <ErrorDialog
                        visible={errorDialogVisible}
                        onDismiss={hideErrorDialog}
                        title="Error"
                        message="All fields are required!"
                    />

                    {/* Login Button */}

                    <CommonButton
                        title="Login"
                        onPress={handleLogin}
                        style={{ marginBottom: 15 }}
                    />

                    {/* Forgot Password Link */}
                    <TouchableOpacity
                        style={styles.forgotPasswordContainer}
                        onPress={handleForgotPassword}
                    >
                        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                    </TouchableOpacity>

                    {/* Sign Up Link */}
                    <View style={styles.signUpContainer}>
                        <Text style={styles.signUpText}>Don't have an account yet? </Text>
                        <TouchableOpacity onPress={handleSignUp}>
                            <Text style={styles.signUpLink}>Sign Up</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: c.background,
    },
    scrollContent: {
        flexGrow: 1,
        paddingHorizontal: 20,
        ...contentContainer,
    },
    form: {
        flex: 1,
        paddingTop: 40,
    },
    welcomeTitle: {
        fontSize: ms(28),
        color: c.textPrimary,
        fontFamily: CustomeFonts.FunnelDisplay_Bold,
        marginBottom: 6,
    },
    welcomeSubtitle: {
        fontSize: 15,
        color: c.textSecondary,
        fontFamily: CustomeFonts.FunnelDisplay_Regular,
        marginBottom: 32,
    },
    forgotPasswordContainer: {
        alignItems: 'center',
        marginBottom: hp(4),
    },
    forgotPasswordText: {
        fontSize: 14,
        color: c.primary,
        fontFamily: CustomeFonts.FunnelDisplay_SemiBold
    },
    signUpContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    signUpText: {
        fontSize: 14,
        color: c.textSecondary,
        fontFamily: CustomeFonts.FunnelDisplay_Regular
    },
    signUpLink: {
        fontSize: 14,
        color: c.primary,
        fontWeight: '700',
        fontFamily: CustomeFonts.FunnelDisplay_Regular
    },

    errorText: {
        color: c.expense,
        textAlign: "center",
        marginVertical: hp(1),
    },
});
