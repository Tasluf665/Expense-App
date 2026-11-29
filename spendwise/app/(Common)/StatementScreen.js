import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { LinearGradient } from 'expo-linear-gradient';
import { useSelector } from 'react-redux';
import {
    format, startOfMonth, endOfMonth, subMonths, startOfDay, endOfDay, subDays, startOfYear,
} from 'date-fns';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { supabase } from '../../lib/supabase';
import { FadeInView, ScalePressable } from '../../components/Motion';
import DatePickerField from '../../components/DatePickerField';
import CommonButton from '../../components/CommonButton';
import { withAlpha } from '../../constant/Palettes';
import { showMessage } from '../../utils/dialogs';
import { STATEMENT_TYPES, fetchStatementData, buildStatementHtml, statementFileName } from '../../utils/statement';
import { exportPdf, isPdfExportAvailable, PDF_REBUILD_MESSAGE } from '../../utils/pdfExport';

const months = Array.from({ length: 12 }, (_, i) => startOfMonth(subMonths(new Date(), i)));

const RANGE_PRESETS = [
    { id: '30d', label: 'Last 30 days', get: () => [startOfDay(subDays(new Date(), 29)), endOfDay(new Date())] },
    { id: '3m', label: 'Last 3 months', get: () => [startOfMonth(subMonths(new Date(), 2)), endOfDay(new Date())] },
    { id: 'ytd', label: 'This year', get: () => [startOfYear(new Date()), endOfDay(new Date())] },
];

export default function StatementScreen() {
    const router = useRouter();
    const { colors } = useAppTheme();
    const styles = useMemo(() => makeStyles(colors), [colors]);
    const currencySymbol = useSelector((state) => state.currency.symbol);

    // Period
    const [periodMode, setPeriodMode] = useState('month'); // 'month' | 'range'
    const [selectedMonth, setSelectedMonth] = useState(months[0]);
    const [rangeStart, setRangeStart] = useState(startOfMonth(new Date()));
    const [rangeEnd, setRangeEnd] = useState(new Date());
    // Filters
    const [type, setType] = useState('all');
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [allCategories, setAllCategories] = useState([]);
    // Preview / export
    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const pdfAvailable = useMemo(() => isPdfExportAvailable(), []);

    const [start, end] = useMemo(() => {
        if (periodMode === 'month') return [startOfMonth(selectedMonth), endOfMonth(selectedMonth)];
        const s = startOfDay(rangeStart);
        const e = endOfDay(rangeEnd);
        return s <= e ? [s, e] : [startOfDay(rangeEnd), endOfDay(rangeStart)];
    }, [periodMode, selectedMonth, rangeStart, rangeEnd]);

    useFocusEffect(
        useCallback(() => {
            (async () => {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;
                const { data } = await supabase.from('categories').select('id, name, icon, color, type').eq('user_id', user.id).order('name');
                setAllCategories(data || []);
            })();
        }, [])
    );

    const visibleCategories = useMemo(
        () => allCategories.filter((c) => type === 'all' || c.type === type),
        [allCategories, type]
    );

    // Drop selected categories that no longer apply to the chosen type
    useEffect(() => {
        if (type === 'transfer') setSelectedCategories([]);
        else setSelectedCategories((prev) => prev.filter((n) => visibleCategories.some((c) => c.name === n)));
    }, [type, visibleCategories]);

    // Live preview of what the statement will contain (debounced)
    useEffect(() => {
        let cancelled = false;
        setPreviewLoading(true);
        const t = setTimeout(async () => {
            try {
                const data = await fetchStatementData({ start, end, type, categories: selectedCategories });
                if (!cancelled) setPreview(data);
            } catch (e) {
                if (!cancelled) setPreview(null);
                console.error('Statement preview error:', e);
            } finally {
                if (!cancelled) setPreviewLoading(false);
            }
        }, 250);
        return () => { cancelled = true; clearTimeout(t); };
    }, [start, end, type, selectedCategories]);

    const toggleCategory = (name) => {
        setSelectedCategories((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));
    };

    const handleGenerate = async () => {
        setExporting(true);
        try {
            const data = await fetchStatementData({ start, end, type, categories: selectedCategories });
            if (data.rows.length === 0) {
                showMessage('Nothing to export', 'No transactions match these filters. Try a different period or category.');
                return;
            }
            const html = buildStatementHtml({ data, start, end, type, categories: selectedCategories, currencySymbol, colors });
            await exportPdf(html, statementFileName(start, end));
        } catch (e) {
            console.error('Statement export error:', e);
            showMessage('Could not create PDF', e.message || 'Something went wrong.');
        } finally {
            setExporting(false);
        }
    };

    const fmt = (n) => `${currencySymbol}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const Chip = ({ active, onPress, label, color, icon }) => (
        <ScalePressable
            onPress={onPress}
            style={[
                styles.chip,
                { backgroundColor: active ? (color || colors.primary) : colors.cardBackground, borderColor: active ? (color || colors.primary) : colors.border },
            ]}
            scaleTo={0.94}
        >
            {icon ? <FontAwesome name={icon} size={12} color={active ? colors.onPrimary : (color || colors.textSecondary)} style={{ marginRight: 6 }} /> : null}
            <Text style={[styles.chipText, { color: active ? colors.onPrimary : colors.textPrimary }]}>{label}</Text>
        </ScalePressable>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.topBar}>
                <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    <FontAwesome name="arrow-left" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Statements</Text>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                <FadeInView>
                    <LinearGradient colors={colors.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
                        <View style={styles.heroBlob} />
                        <View style={styles.heroIcon}>
                            <FontAwesome name="file-pdf-o" size={22} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.heroTitle}>Download a statement</Text>
                            <Text style={styles.heroText}>Pick a period and filters, then save or share it as a PDF.</Text>
                        </View>
                    </LinearGradient>
                </FadeInView>

                {/* PERIOD */}
                <FadeInView delay={60}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>PERIOD</Text>
                    <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        <View style={[styles.segment, { backgroundColor: colors.inputBackground }]}>
                            {[{ id: 'month', label: 'Month' }, { id: 'range', label: 'Date range' }].map((o) => (
                                <TouchableOpacity
                                    key={o.id}
                                    onPress={() => setPeriodMode(o.id)}
                                    style={[styles.segmentBtn, periodMode === o.id && { backgroundColor: colors.cardBackground, shadowColor: colors.shadow, ...styles.segmentActive }]}
                                    activeOpacity={0.8}
                                >
                                    <Text style={[styles.segmentText, { color: periodMode === o.id ? colors.primary : colors.textSecondary }]}>{o.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {periodMode === 'month' ? (
                            <View style={styles.monthGrid}>
                                {months.map((m) => {
                                    const active = format(m, 'yyyy-MM') === format(selectedMonth, 'yyyy-MM');
                                    return (
                                        <ScalePressable
                                            key={m.toISOString()}
                                            onPress={() => setSelectedMonth(m)}
                                            scaleTo={0.94}
                                            style={[
                                                styles.monthItem,
                                                { backgroundColor: active ? colors.primary : colors.inputBackground, borderColor: active ? colors.primary : colors.border },
                                            ]}
                                        >
                                            <Text style={[styles.monthName, { color: active ? colors.onPrimary : colors.textPrimary }]}>{format(m, 'MMM')}</Text>
                                            <Text style={[styles.monthYear, { color: active ? withAlpha('#FFFFFF', 0.8) : colors.textMuted }]}>{format(m, 'yyyy')}</Text>
                                        </ScalePressable>
                                    );
                                })}
                            </View>
                        ) : (
                            <FadeInView duration={250}>
                                <View style={styles.presetRow}>
                                    {RANGE_PRESETS.map((p) => (
                                        <Chip
                                            key={p.id}
                                            label={p.label}
                                            active={false}
                                            onPress={() => {
                                                const [s, e] = p.get();
                                                setRangeStart(s);
                                                setRangeEnd(e);
                                            }}
                                        />
                                    ))}
                                </View>
                                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>From</Text>
                                <DatePickerField value={rangeStart} onChange={setRangeStart} />
                                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>To</Text>
                                <DatePickerField value={rangeEnd} onChange={setRangeEnd} style={{ marginBottom: 4 }} />
                            </FadeInView>
                        )}
                    </View>
                </FadeInView>

                {/* TYPE */}
                <FadeInView delay={120}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>TRANSACTIONS</Text>
                    <View style={styles.chipRow}>
                        {STATEMENT_TYPES.map((t) => (
                            <Chip
                                key={t.id}
                                label={t.label}
                                active={type === t.id}
                                onPress={() => setType(t.id)}
                                color={t.id === 'income' ? colors.income : t.id === 'expense' ? colors.expense : t.id === 'transfer' ? colors.transfer : colors.primary}
                                icon={t.id === 'income' ? 'arrow-down' : t.id === 'expense' ? 'arrow-up' : t.id === 'transfer' ? 'exchange' : 'list'}
                            />
                        ))}
                    </View>
                </FadeInView>

                {/* CATEGORIES */}
                {type !== 'transfer' && (
                    <FadeInView delay={180}>
                        <View style={styles.sectionRow}>
                            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>CATEGORIES</Text>
                            {selectedCategories.length > 0 && (
                                <TouchableOpacity onPress={() => setSelectedCategories([])}>
                                    <Text style={[styles.clearText, { color: colors.primary }]}>Clear</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                        <View style={styles.chipRow}>
                            <Chip label="All categories" active={selectedCategories.length === 0} onPress={() => setSelectedCategories([])} />
                            {visibleCategories.map((c) => (
                                <Chip
                                    key={c.id}
                                    label={c.name}
                                    icon={c.icon}
                                    color={c.color}
                                    active={selectedCategories.includes(c.name)}
                                    onPress={() => toggleCategory(c.name)}
                                />
                            ))}
                        </View>
                        {selectedCategories.length > 0 && type === 'all' && (
                            <Text style={[styles.hint, { color: colors.textMuted }]}>Transfers are left out when you filter by category.</Text>
                        )}
                    </FadeInView>
                )}

                {/* PREVIEW */}
                <FadeInView delay={240}>
                    <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>PREVIEW</Text>
                    <View style={[styles.card, styles.previewCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                        <View style={styles.previewHeader}>
                            <FontAwesome name="calendar" size={14} color={colors.primary} />
                            <Text style={[styles.previewPeriod, { color: colors.textPrimary }]}>
                                {format(start, 'dd MMM yyyy')} – {format(end, 'dd MMM yyyy')}
                            </Text>
                            {previewLoading && <ActivityIndicator size="small" color={colors.primary} />}
                        </View>
                        <View style={styles.previewStats}>
                            <View style={styles.previewStat}>
                                <Text style={[styles.previewValue, { color: colors.textPrimary }]}>{preview ? preview.rows.length : '–'}</Text>
                                <Text style={[styles.previewLabel, { color: colors.textSecondary }]}>Transactions</Text>
                            </View>
                            {(type === 'all' || type === 'income') && (
                                <View style={styles.previewStat}>
                                    <Text style={[styles.previewValue, { color: colors.income }]} numberOfLines={1} adjustsFontSizeToFit>{preview ? fmt(preview.totals.income) : '–'}</Text>
                                    <Text style={[styles.previewLabel, { color: colors.textSecondary }]}>Money in</Text>
                                </View>
                            )}
                            {(type === 'all' || type === 'expense') && (
                                <View style={styles.previewStat}>
                                    <Text style={[styles.previewValue, { color: colors.expense }]} numberOfLines={1} adjustsFontSizeToFit>{preview ? fmt(preview.totals.expense) : '–'}</Text>
                                    <Text style={[styles.previewLabel, { color: colors.textSecondary }]}>Money out</Text>
                                </View>
                            )}
                            {type === 'transfer' && (
                                <View style={styles.previewStat}>
                                    <Text style={[styles.previewValue, { color: colors.transfer }]} numberOfLines={1} adjustsFontSizeToFit>{preview ? fmt(preview.totals.transfer) : '–'}</Text>
                                    <Text style={[styles.previewLabel, { color: colors.textSecondary }]}>Transferred</Text>
                                </View>
                            )}
                        </View>
                    </View>
                </FadeInView>

                {!pdfAvailable && (
                    <View style={[styles.warning, { backgroundColor: colors.expenseLight, borderColor: colors.expense }]}>
                        <FontAwesome name="exclamation-triangle" size={14} color={colors.expense} style={{ marginTop: 2 }} />
                        <Text style={[styles.warningText, { color: colors.textPrimary }]}>{PDF_REBUILD_MESSAGE}</Text>
                    </View>
                )}

                <CommonButton
                    title={preview && preview.rows.length === 0 ? 'No transactions to export' : 'Generate PDF'}
                    onPress={handleGenerate}
                    loading={exporting}
                    disabled={!pdfAvailable || !preview || preview.rows.length === 0}
                    style={{ marginTop: 20 }}
                />
                <Text style={[styles.hint, { color: colors.textMuted, textAlign: 'center', marginTop: 10 }]}>
                    You can save the PDF to your phone or share it from the next screen.
                </Text>
            </ScrollView>
        </View>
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
    hero: { flexDirection: 'row', alignItems: 'center', borderRadius: 24, padding: 18, overflow: 'hidden', gap: 14 },
    heroBlob: { position: 'absolute', width: 180, height: 180, borderRadius: 90, top: -80, right: -50, backgroundColor: 'rgba(255,255,255,0.1)' },
    heroIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    heroTitle: { color: '#FFFFFF', fontSize: ms(17), fontWeight: '700', marginBottom: 3 },
    heroText: { color: 'rgba(255,255,255,0.85)', fontSize: ms(13), lineHeight: 18 },
    sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 22, marginBottom: 10, marginLeft: 4 },
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    clearText: { fontSize: 13, fontWeight: '700', marginBottom: 10, marginRight: 4 },
    card: { borderRadius: 22, borderWidth: 1, padding: 14 },
    segment: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: 14 },
    segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
    segmentActive: { shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2 },
    segmentText: { fontSize: ms(14), fontWeight: '700' },
    monthGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
    monthItem: { width: '23.5%', borderRadius: 14, borderWidth: 1, paddingVertical: 10, alignItems: 'center' },
    monthName: { fontSize: ms(14), fontWeight: '700' },
    monthYear: { fontSize: ms(11), marginTop: 1 },
    presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 2 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
    chipText: { fontSize: ms(13), fontWeight: '600' },
    hint: { fontSize: 12, marginTop: 8, marginLeft: 4 },
    warning: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 20 },
    warningText: { flex: 1, fontSize: 13, lineHeight: 19 },
    previewCard: { paddingVertical: 16 },
    previewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
    previewPeriod: { flex: 1, fontSize: ms(14), fontWeight: '600' },
    previewStats: { flexDirection: 'row', gap: 10 },
    previewStat: { flex: 1, backgroundColor: c.inputBackground, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 10 },
    previewValue: { fontSize: ms(16), fontWeight: '800', marginBottom: 2 },
    previewLabel: { fontSize: ms(11), fontWeight: '600' },
});
