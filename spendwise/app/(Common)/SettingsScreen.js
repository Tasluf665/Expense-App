import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { useSelector, useDispatch } from 'react-redux';
import { toggleTheme, setPalette } from '../../utils/themeSlice';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { PALETTES, PALETTE_ORDER, buildColors } from '../../constant/Palettes';
import { FadeInView, ScalePressable } from '../../components/Motion';

export default function SettingsScreen() {
    const router = useRouter();
    const dispatch = useDispatch();
    const selectedCurrency = useSelector((state) => state.currency.selectedCurrency);
    const { colors, mode, palette } = useAppTheme();

    const renderSettingItem = (icon, title, value, onPress, right) => (
        <TouchableOpacity style={styles.itemContainer} onPress={onPress} activeOpacity={0.7} disabled={!onPress}>
            <View style={[styles.itemIcon, { backgroundColor: colors.primaryLight }]}>
                <FontAwesome name={icon} size={16} color={colors.primary} />
            </View>
            <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{title}</Text>
            <View style={styles.itemRight}>
                {value ? <Text style={[styles.itemValue, { color: colors.textSecondary }]}>{value}</Text> : null}
                {right || <FontAwesome name="angle-right" size={20} color={colors.textMuted} />}
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    <FontAwesome name="arrow-left" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Settings</Text>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                {/* Appearance */}
                <FadeInView>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>APPEARANCE</Text>
                    <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Colour theme</Text>
                        <View style={styles.paletteGrid}>
                            {PALETTE_ORDER.map((id) => {
                                const p = buildColors(id, mode);
                                const active = palette === id;
                                return (
                                    <ScalePressable
                                        key={id}
                                        onPress={() => dispatch(setPalette(id))}
                                        style={[
                                            styles.paletteItem,
                                            { borderColor: active ? colors.primary : colors.border, backgroundColor: colors.inputBackground },
                                        ]}
                                    >
                                        <LinearGradient colors={p.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.paletteSwatch}>
                                            {active && (
                                                <View style={styles.paletteCheck}>
                                                    <FontAwesome name="check" size={12} color={p.primary} />
                                                </View>
                                            )}
                                        </LinearGradient>
                                        <View style={styles.paletteDots}>
                                            <View style={[styles.dot, { backgroundColor: p.income }]} />
                                            <View style={[styles.dot, { backgroundColor: p.expense }]} />
                                            <View style={[styles.dot, { backgroundColor: p.transfer }]} />
                                        </View>
                                        <Text style={[styles.paletteName, { color: active ? colors.primary : colors.textPrimary }]}>
                                            {PALETTES[id].name}
                                        </Text>
                                    </ScalePressable>
                                );
                            })}
                        </View>

                        <View style={[styles.separator, { backgroundColor: colors.divider }]} />

                        {renderSettingItem(
                            mode === 'dark' ? 'moon-o' : 'sun-o',
                            'Dark mode',
                            null,
                            () => dispatch(toggleTheme()),
                            // The whole row toggles; the switch only displays the state
                            // (otherwise a tap would toggle twice: once for the switch, once for the row)
                            <View pointerEvents="none">
                                <Switch
                                    value={mode === 'dark'}
                                    trackColor={{ false: colors.border, true: colors.primary }}
                                    thumbColor="#FFFFFF"
                                    activeThumbColor="#FFFFFF"
                                />
                            </View>
                        )}
                    </View>
                </FadeInView>

                {/* Preferences */}
                <FadeInView delay={80}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>PREFERENCES</Text>
                    <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        {renderSettingItem('money', 'Currency', selectedCurrency, () => router.push('/(Common)/CurrencyScreen'))}
                        <View style={[styles.separator, { backgroundColor: colors.divider }]} />
                        {renderSettingItem('tags', 'Categories', null, () => router.push('/(Common)/CategoryListScreen'))}
                    </View>
                </FadeInView>

                {/* Security */}
                <FadeInView delay={120}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SECURITY</Text>
                    <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        {renderSettingItem('lock', 'Change password', null, () => router.push('/(Common)/ChangePasswordScreen'))}
                    </View>
                </FadeInView>

                {/* Support */}
                <FadeInView delay={160}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SUPPORT</Text>
                    <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        {renderSettingItem('info-circle', 'About', null, () => router.push('/(Common)/AboutScreen'))}
                        <View style={[styles.separator, { backgroundColor: colors.divider }]} />
                        {renderSettingItem('question-circle', 'Help', null, () => router.push('/(Common)/HelpScreen'))}
                    </View>
                </FadeInView>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    topBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: headerTop(12),
        paddingBottom: 12,
    },
    backBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: 18, fontWeight: '700' },
    content: { flex: 1, paddingHorizontal: 20, ...contentContainer },
    sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 20, marginBottom: 10, marginLeft: 4 },
    card: { borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 6 },
    cardTitle: { fontSize: 15, fontWeight: '600', marginTop: 12, marginBottom: 12 },
    paletteGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: 14 },
    paletteItem: { width: '48%', borderRadius: 18, borderWidth: 2, padding: 10 },
    paletteSwatch: { height: 56, borderRadius: 12, alignItems: 'flex-end', justifyContent: 'flex-start', padding: 6 },
    paletteCheck: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    paletteDots: { flexDirection: 'row', gap: 5, marginTop: 8 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    paletteName: { fontSize: 14, fontWeight: '700', marginTop: 6 },
    separator: { height: 1 },
    itemContainer: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
    itemIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
    itemTitle: { flex: 1, fontSize: 16, fontWeight: '500' },
    itemRight: { flexDirection: 'row', alignItems: 'center' },
    itemValue: { fontSize: 14, marginRight: 10 },
});
