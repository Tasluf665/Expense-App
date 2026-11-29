// SpendWise colour system.
// Every screen reads colours through useAppTheme() (utils/useAppTheme.js), so switching
// palette or light/dark mode in Settings re-colours the whole app.

const shared = {
    onPrimary: '#FFFFFF',
    white: '#FFFFFF',
    black: '#000000',
    overlay: 'rgba(8, 15, 20, 0.45)',
    shadow: '#0B1A1F',
};

// Per-palette brand colours. Semantic colours (income / expense / transfer) are tuned
// per palette so they sit well next to the brand colour.
export const PALETTES = {
    ocean: {
        id: 'ocean',
        name: 'Ocean Teal',
        light: {
            primary: '#0D9488', primaryDark: '#0F766E', primaryLight: '#CCFBF1', accent: '#0EA5E9',
            gradient: ['#0F766E', '#0D9488', '#14B8A6'],
            background: '#F4F8F8', cardBackground: '#FFFFFF', inputBackground: '#F1F6F6',
            textPrimary: '#0F2C2C', textSecondary: '#5F7A7A', textMuted: '#93A9A9',
            border: '#E2ECEC', divider: '#EAF1F1',
            income: '#16A34A', incomeLight: '#DCFCE7',
            expense: '#E11D48', expenseLight: '#FFE4E9',
            transfer: '#0284C7', transferLight: '#E0F2FE',
        },
        dark: {
            primary: '#2DD4BF', primaryDark: '#14B8A6', primaryLight: '#123B38', accent: '#38BDF8',
            gradient: ['#0B3B38', '#0F766E', '#0D9488'],
            background: '#0A1214', cardBackground: '#121E21', inputBackground: '#172629',
            textPrimary: '#E6F2F1', textSecondary: '#8FA9A8', textMuted: '#5E7675',
            border: '#1F2E2F', divider: '#1C2B2D',
            income: '#4ADE80', incomeLight: '#123222',
            expense: '#FB7185', expenseLight: '#3A1720',
            transfer: '#38BDF8', transferLight: '#0E2A3A',
        },
    },
    emerald: {
        id: 'emerald',
        name: 'Emerald',
        light: {
            primary: '#059669', primaryDark: '#047857', primaryLight: '#D1FAE5', accent: '#0F172A',
            gradient: ['#0F172A', '#134E4A', '#047857'],
            background: '#F6F8FA', cardBackground: '#FFFFFF', inputBackground: '#F1F5F9',
            textPrimary: '#0F172A', textSecondary: '#64748B', textMuted: '#94A3B8',
            border: '#E2E8F0', divider: '#EEF2F6',
            income: '#059669', incomeLight: '#D1FAE5',
            expense: '#F43F5E', expenseLight: '#FFE4E6',
            transfer: '#3B82F6', transferLight: '#DBEAFE',
        },
        dark: {
            primary: '#34D399', primaryDark: '#10B981', primaryLight: '#0F3A2C', accent: '#94A3B8',
            gradient: ['#020617', '#0F2A2A', '#065F46'],
            background: '#0B0F17', cardBackground: '#131A26', inputBackground: '#192233',
            textPrimary: '#E2E8F0', textSecondary: '#94A3B8', textMuted: '#64748B',
            border: '#1E293B', divider: '#1A2333',
            income: '#34D399', incomeLight: '#0F3A2C',
            expense: '#FB7185', expenseLight: '#3B1620',
            transfer: '#60A5FA', transferLight: '#14284A',
        },
    },
    indigo: {
        id: 'indigo',
        name: 'Indigo',
        light: {
            primary: '#6366F1', primaryDark: '#4F46E5', primaryLight: '#E0E7FF', accent: '#8B5CF6',
            gradient: ['#4F46E5', '#6366F1', '#8B5CF6'],
            background: '#F6F6FB', cardBackground: '#FFFFFF', inputBackground: '#F2F2F9',
            textPrimary: '#1E1B4B', textSecondary: '#6B7280', textMuted: '#9CA3AF',
            border: '#E5E7F0', divider: '#EEEFF6',
            income: '#22C55E', incomeLight: '#DCFCE7',
            expense: '#EF4444', expenseLight: '#FEE2E2',
            transfer: '#0EA5E9', transferLight: '#E0F2FE',
        },
        dark: {
            primary: '#818CF8', primaryDark: '#6366F1', primaryLight: '#25264D', accent: '#A78BFA',
            gradient: ['#1E1B4B', '#3730A3', '#5B21B6'],
            background: '#0D0D18', cardBackground: '#161627', inputBackground: '#1D1D33',
            textPrimary: '#E7E7F7', textSecondary: '#9A9AB8', textMuted: '#6B6B88',
            border: '#26263D', divider: '#202034',
            income: '#4ADE80', incomeLight: '#14301F',
            expense: '#F87171', expenseLight: '#3A1818',
            transfer: '#38BDF8', transferLight: '#0E2A3A',
        },
    },
    sunset: {
        id: 'sunset',
        name: 'Sunset',
        light: {
            primary: '#EA580C', primaryDark: '#C2410C', primaryLight: '#FFEDD5', accent: '#DB2777',
            gradient: ['#C2410C', '#EA580C', '#F472B6'],
            background: '#FBF7F4', cardBackground: '#FFFFFF', inputBackground: '#F8F1EC',
            textPrimary: '#2A1A12', textSecondary: '#8A6F63', textMuted: '#B59E93',
            border: '#F0E4DC', divider: '#F5ECE6',
            income: '#16A34A', incomeLight: '#DCFCE7',
            expense: '#DC2626', expenseLight: '#FEE2E2',
            transfer: '#2563EB', transferLight: '#DBEAFE',
        },
        dark: {
            primary: '#FB923C', primaryDark: '#F97316', primaryLight: '#3D2414', accent: '#F472B6',
            gradient: ['#431407', '#9A3412', '#BE185D'],
            background: '#130D0A', cardBackground: '#1E1512', inputBackground: '#261B17',
            textPrimary: '#F7ECE6', textSecondary: '#B59E93', textMuted: '#7D6A61',
            border: '#33251F', divider: '#2A1F1A',
            income: '#4ADE80', incomeLight: '#14301F',
            expense: '#F87171', expenseLight: '#3A1818',
            transfer: '#60A5FA', transferLight: '#14284A',
        },
    },
};

export const PALETTE_ORDER = ['ocean', 'emerald', 'indigo', 'sunset'];
export const DEFAULT_PALETTE = 'ocean';

const cache = {};

// Returns the full colour set for a palette + mode. Results are cached so the object
// identity is stable (safe to use in useMemo dependencies).
export const buildColors = (paletteId = DEFAULT_PALETTE, mode = 'light') => {
    const key = `${paletteId}:${mode}`;
    if (cache[key]) return cache[key];
    const palette = PALETTES[paletteId] || PALETTES[DEFAULT_PALETTE];
    const base = mode === 'dark' ? palette.dark : palette.light;
    const colors = {
        ...shared,
        ...base,
        isDark: mode === 'dark',
        mode,
        paletteId: palette.id,
        // Gradients for the add-transaction headers and cards
        expenseGradient: [base.expense, shade(base.expense, -0.18)],
        incomeGradient: [base.income, shade(base.income, -0.18)],
        transferGradient: [base.transfer, shade(base.transfer, -0.18)],
        // Back-compat alias used by a few screens
        surface: base.cardBackground,
    };
    cache[key] = colors;
    return colors;
};

// Lighten (amount > 0) or darken (amount < 0) a #RRGGBB colour.
export function shade(hex, amount) {
    const n = parseInt(hex.slice(1, 7), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const t = amount < 0 ? 0 : 255;
    const p = Math.abs(amount);
    r = Math.round((t - r) * p + r);
    g = Math.round((t - g) * p + g);
    b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
}

// Adds alpha to a #RRGGBB colour, e.g. withAlpha('#0D9488', 0.12)
export const withAlpha = (hex, alpha) => {
    if (!hex || hex[0] !== '#' || hex.length < 7) return hex;
    const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255).toString(16).padStart(2, '0');
    return hex.slice(0, 7) + a;
};
