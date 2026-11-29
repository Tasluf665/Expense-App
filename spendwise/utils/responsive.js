// Responsive helpers. Sizes are designed for a 375pt-wide phone and scaled for
// small phones (≈320pt) up to large phones/tablets, with clamping so text never gets
// too small or comically large.
import { Dimensions, PixelRatio, Platform } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';

const { width, height } = Dimensions.get('window');
const shortSide = Math.min(width, height);
const BASE_WIDTH = 375;

const ratio = Math.min(Math.max(shortSide / BASE_WIDTH, 0.85), 1.2);

// Linear scale (layout sizes)
export const scale = (size) => PixelRatio.roundToNearestPixel(size * ratio);

// Moderate scale (fonts): only part of the difference is applied
export const ms = (size, factor = 0.5) => PixelRatio.roundToNearestPixel(size + (scale(size) - size) * factor);

export const isSmallDevice = shortSide < 360;
export const isTablet = shortSide >= 600;

// Max width for main content on tablets / wide web windows, so cards don't stretch edge to edge
export const CONTENT_MAX_WIDTH = 640;
export const contentContainer = { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' };

// Status-bar / notch height known at app start (edge-to-edge on Android, notch on iOS)
const startTopInset = initialWindowMetrics?.insets?.top ?? (Platform.OS === 'web' ? 0 : 24);

// Top padding for screen headers: clears the status bar / notch plus a little breathing room
export const headerTop = (extra = 16) => Math.max(startTopInset, Platform.OS === 'web' ? 12 : 20) + extra;
