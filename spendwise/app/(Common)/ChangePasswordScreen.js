import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { FadeInView } from '../../components/Motion';
import PasswordInput from '../../components/PasswordInput';
import CommonButton from '../../components/CommonButton';
import SuccessDialog from '../../components/SuccessDialog';
import { changePasswordWithVerification } from '../../utils/authService';

const MIN_LENGTH = 8;

export default function ChangePasswordScreen() {
    const router = useRouter();
    const { colors } = useAppTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);

    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);

    const rules = [
        { ok: next.length >= MIN_LENGTH, label: `At least ${MIN_LENGTH} characters` },
        { ok: /[A-Za-z]/.test(next) && /\d/.test(next), label: 'Letters and numbers' },
        { ok: next.length > 0 && next !== current, label: 'Different from your current password' },
        { ok: next.length > 0 && next === confirm, label: 'Both new passwords match' },
    ];
    const strength = rules.slice(0, 2).filter((r) => r.ok).length + (/[^A-Za-z0-9]/.test(next) && next.length >= MIN_LENGTH ? 1 : 0);
    const strengthLabel = ['Too weak', 'Weak', 'Good', 'Strong'][strength];
    const strengthColor = [colors.expense, '#F59E0B', colors.primary, colors.income][strength];
    const canSubmit = current.length > 0 && rules.every((r) => r.ok) && !saving;

    const handleSubmit = async () => {
        setError('');
        if (!canSubmit) {
            setError(current ? 'Please meet all the password requirements.' : 'Enter your current password.');
            return;
        }
        setSaving(true);
        try {
            await changePasswordWithVerification({ currentPassword: current, newPassword: next });
            setCurrent('');
            setNext('');
            setConfirm('');
            setDone(true);
        } catch (e) {
            setError(e.message || 'Could not change your password.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    <FontAwesome name="arrow-left" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Change password</Text>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <FadeInView>
                    <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
                        <View style={styles.heroBlob} />
                        <View style={styles.heroIcon}>
                            <FontAwesome name="lock" size={22} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.heroTitle}>Keep your account safe</Text>
                            <Text style={styles.heroText}>Enter your current password, then choose a new one.</Text>
                        </View>
                    </LinearGradient>
                </FadeInView>

                <FadeInView delay={80}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>Current password</Text>
                    <PasswordInput placeholder="Current password" value={current} onChangeText={(t) => { setCurrent(t); setError(''); }} textContentType="password" autoComplete="current-password" />

                    <Text style={[styles.label, { color: colors.textSecondary }]}>New password</Text>
                    <PasswordInput placeholder="New password" value={next} onChangeText={(t) => { setNext(t); setError(''); }} icon="key-outline" textContentType="newPassword" autoComplete="new-password" />

                    {next.length > 0 && (
                        <View style={styles.strengthRow}>
                            <View style={[styles.strengthTrack, { backgroundColor: colors.inputBackground }]}>
                                {[0, 1, 2].map((i) => (
                                    <View key={i} style={[styles.strengthSeg, { backgroundColor: i < Math.max(1, strength) ? strengthColor : colors.border }]} />
                                ))}
                            </View>
                            <Text style={[styles.strengthText, { color: strengthColor }]}>{strengthLabel}</Text>
                        </View>
                    )}

                    <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm new password</Text>
                    <PasswordInput placeholder="Repeat new password" value={confirm} onChangeText={(t) => { setConfirm(t); setError(''); }} icon="key-outline" textContentType="newPassword" autoComplete="new-password" />
                </FadeInView>

                <FadeInView delay={140} style={[styles.rules, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    {rules.map((r) => (
                        <View key={r.label} style={styles.ruleRow}>
                            <FontAwesome name={r.ok ? 'check-circle' : 'circle-o'} size={15} color={r.ok ? colors.income : colors.textMuted} />
                            <Text style={[styles.ruleText, { color: r.ok ? colors.textPrimary : colors.textSecondary }]}>{r.label}</Text>
                        </View>
                    ))}
                </FadeInView>

                {error ? (
                    <View style={[styles.errorBox, { backgroundColor: colors.expenseLight }]}>
                        <FontAwesome name="exclamation-circle" size={14} color={colors.expense} style={{ marginTop: 2 }} />
                        <Text style={[styles.errorText, { color: colors.expense }]}>{error}</Text>
                    </View>
                ) : null}

                <CommonButton title="Update password" onPress={handleSubmit} loading={saving} disabled={!canSubmit} style={{ marginTop: 18 }} />

                <TouchableOpacity onPress={() => router.push('/ForgotPasswordScreen')} style={styles.forgot}>
                    <Text style={[styles.forgotText, { color: colors.primary }]}>Forgot your current password?</Text>
                </TouchableOpacity>
            </ScrollView>

            <SuccessDialog
                visible={done}
                onDismiss={() => { setDone(false); router.back(); }}
                title="Password changed"
                message="Use your new password the next time you log in."
            />
        </KeyboardAvoidingView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        ...contentContainer,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: headerTop(12),
        paddingBottom: 12,
    },
    backBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: ms(18), fontWeight: '700' },
    scroll: { ...contentContainer, paddingHorizontal: 20, paddingBottom: 48 },
    hero: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, padding: 18, overflow: 'hidden', gap: 14, marginBottom: 20 },
    heroBlob: { position: 'absolute', width: 180, height: 180, borderRadius: 90, top: -80, right: -50, backgroundColor: 'rgba(255,255,255,0.1)' },
    heroIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    heroTitle: { color: '#FFFFFF', fontSize: ms(17), fontWeight: '700', marginBottom: 3 },
    heroText: { color: 'rgba(255,255,255,0.85)', fontSize: ms(13), lineHeight: 18 },
    label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 2 },
    strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -8, marginBottom: 16 },
    strengthTrack: { flex: 1, flexDirection: 'row', gap: 4, padding: 3, borderRadius: 6 },
    strengthSeg: { flex: 1, height: 5, borderRadius: 3 },
    strengthText: { fontSize: 12, fontWeight: '700', width: 64, textAlign: 'right' },
    rules: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 },
    ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    ruleText: { fontSize: ms(13) },
    errorBox: { flexDirection: 'row', gap: 8, borderRadius: 14, padding: 12, marginTop: 14 },
    errorText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
    forgot: { alignSelf: 'center', paddingVertical: 16 },
    forgotText: { fontSize: 14, fontWeight: '600' },
});
