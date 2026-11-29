import { useSelector } from 'react-redux';
import { buildColors, DEFAULT_PALETTE } from '../constant/Palettes';

// Single source of truth for colours in every screen.
export default function useAppTheme() {
    const mode = useSelector((state) => state.theme?.mode) || 'light';
    const palette = useSelector((state) => state.theme?.palette) || DEFAULT_PALETTE;
    const colors = buildColors(palette, mode);
    return { colors, mode, palette, isDark: mode === 'dark' };
}
