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
import Checkbox from 'expo-checkbox';
import { router } from 'expo-router';
import { useDispatch, useSelector } from "react-redux";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";

import CommonButton from '../../components/CommonButton';
import CustomInput from '../../components/CustomInput';
import PasswordInput from '../../components/PasswordInput';
import LoadingActivityIndicator from '../../components/LoadingActivityIndicator';
import { getErrorMessage } from '../../constant/HelperFun';
import SuccessDialog from '../../components/SuccessDialog';
import ErrorDialog from '../../components/ErrorDialog';
import CustomeFonts from '../../constant/CustomeFonts';
import CustomeTitle from '../../components/CustomeTitle';
import { signupUser, resetError } from "../../utils/authSlice";
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { FadeInView } from '../../components/Motion';


export default function SignUpScreen() {
    const { colors } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);
    const dispatch = useDispatch();
    const { loading, signupError } = useSelector((state) => state.auth);

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isAgreed, setIsAgreed] = useState(false);

    const [dialogVisible, setDialogVisible] = useState(false);
    const [aggreeDialogVisible, setAgreeDialogVisible] = useState(false);
    const [errorDialogVisible, setErrorDialogVisible] = useState(false);

    const hideDialog = () => {
        setDialogVisible(false);
        router.replace('/LoginScreen');
    };

    const hideErrorDialog = () => {
        setErrorDialogVisible(false);
    };

    const hideAgreeDialog = () => {
        setAgreeDialogVisible(false);
    }

    const handleSignUp = async () => {
        if (!name || !email || !password) {
            setErrorDialogVisible(true);
            return;
        }
        if (!isAgreed) {
            setAgreeDialogVisible(true);
            return;
        }

        dispatch(signupUser({ username: name, email, password }))
            .unwrap()
            .then(() => {
                setDialogVisible(true)
            })
            .catch((err) => {
                console.log('Signup error:', err);
            });
    };

    const handleLogin = () => {
        router.push('/LoginScreen');
    };

    const goBack = () => {
        router.back();
    };

    useEffect(() => {
        if (signupError) {
            setTimeout(() => {
                dispatch(resetError());
            }, 3000);
        }
    }, [signupError, dispatch]);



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
                <CustomeTitle title="Sign Up" goBack={goBack} />

                {/* Form */}
                <View style={styles.form}>
                    <FadeInView>
                        <Text style={styles.welcomeTitle}>Create your account</Text>
                        <Text style={styles.welcomeSubtitle}>Start managing your money in a minute.</Text>
                    </FadeInView>
                    {/* Name Input */}
                    <CustomInput
                        placeholder="Name"
                        value={name}
                        onChangeText={setName}
                        autoCapitalize="words"
                        icon="person-outline"
                    />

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
                    {signupError && (
                        <Text style={styles.errorText}>
                            {getErrorMessage(signupError)}
                        </Text>
                    )}

                    <SuccessDialog
                        visible={dialogVisible}
                        onDismiss={hideDialog}
                        title="Congratulations"
                        message="Account created! Verify your email."
                    />

                    <ErrorDialog
                        visible={errorDialogVisible}
                        onDismiss={hideErrorDialog}
                        title="Error"
                        message="All fields are required!"
                    />

                    <ErrorDialog
                        visible={aggreeDialogVisible}
                        onDismiss={hideAgreeDialog}
                        title="Error"
                        message="Please agree to Terms of Service and Privacy Policy!"
                    />

                    {/* Terms Checkbox */}
                    <View style={styles.checkboxContainer}>
                        <Checkbox
                            value={isAgreed}
                            onValueChange={setIsAgreed}
                            color={isAgreed ? colors.primary : undefined}
                            style={styles.checkbox}
                        />
                        <Text style={styles.checkboxText}>
                            By signing up, you agree to the{' '}
                            <Text style={styles.linkText}>Terms of Service and Privacy Policy</Text>
                        </Text>
                    </View>

                    {/* Sign Up Button */}
                    <CommonButton
                        title="Sign Up"
                        onPress={handleSignUp}
                        style={{ marginBottom: 15 }}
                    />

                    {/* Login Link */}
                    <View style={styles.loginContainer}>
                        <Text style={styles.loginText}>Already have an account? </Text>
                        <TouchableOpacity onPress={handleLogin}>
                            <Text style={styles.loginLink}>Login</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const makeStyles = (c) => StyleSheet.create({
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
        paddingTop: hp(5),
    },
    checkboxContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginTop: 10,
        marginBottom: 30,
    },
    checkbox: {
        marginRight: 12,
        borderRadius: 4,
        width: 24,
        height: 24,
        borderWidth: 2,
        borderColor: c.primary,
    },
    checkboxText: {
        flex: 1,
        fontSize: 14,
        color: c.textPrimary,
        lineHeight: 20,
        fontFamily: CustomeFonts.FunnelDisplay_Regular
    },
    linkText: {
        color: c.primary,
    },
    loginContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loginText: {
        fontSize: 14,
        color: c.textSecondary,
        fontFamily: CustomeFonts.FunnelDisplay_Regular
    },
    loginLink: {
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
