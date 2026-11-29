// Legacy static colours. New code should use useAppTheme() instead, which follows the
// palette and light/dark mode chosen in Settings. These values match the default
// palette (Ocean Teal, light) so anything still importing this file looks consistent.
import { buildColors } from './Palettes';

const c = buildColors('ocean', 'light');

const Colors = {
    Primary: c.primary,
    Secondary: c.primaryLight,
    Background: c.background,

    GradientStart: c.gradient[0],
    GradientMiddle: c.gradient[1],
    GradientEnd: c.gradient[2],

    TextPrimary: '#FFFFFF',
    TextSecondary: c.primaryDark,
    TextBlack: c.textPrimary,
    TextGray: c.textSecondary,

    BorderLight: c.divider,
    BorderDark: c.border,

    Red: c.expense,
};

export default Colors;
