import { StyleSheet, Text, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import CustomeFonts from '../constant/CustomeFonts';
import useAppTheme from '../utils/useAppTheme';
import { ScalePressable } from './Motion';

// variant: 'primary' (gradient) | 'secondary' (soft tint) | 'outline'
export default function CommonButton({
    title,
    onPress,
    variant = 'primary',
    backgroundColor,
    textColor,
    loading = false,
    disabled = false,
    style,
    textStyle,
}) {
    const { colors } = useAppTheme();

    const isPrimary = variant === 'primary' && !backgroundColor;
    const bg = backgroundColor || (variant === 'secondary' ? colors.primaryLight : variant === 'outline' ? 'transparent' : colors.primary);
    const fg = textColor || (variant === 'primary' ? colors.onPrimary : colors.primary);

    const content = loading
        ? <ActivityIndicator color={fg} />
        : <Text style={[styles.text, { color: fg }, textStyle]}>{title}</Text>;

    return (
        <ScalePressable
            onPress={onPress}
            disabled={disabled || loading}
            style={[
                styles.button,
                !isPrimary && { backgroundColor: bg },
                variant === 'outline' && { borderWidth: 1.5, borderColor: colors.primary },
                isPrimary && { shadowColor: colors.primary },
                isPrimary && styles.shadow,
                (disabled || loading) && { opacity: 0.6 },
                style,
            ]}
        >
            {isPrimary ? (
                <LinearGradient
                    colors={[colors.primaryDark, colors.primary]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.gradient}
                >
                    {content}
                </LinearGradient>
            ) : content}
        </ScalePressable>
    );
}

const styles = StyleSheet.create({
    button: {
        minHeight: 56,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    gradient: {
        alignSelf: 'stretch',
        minHeight: 56,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
    },
    shadow: {
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
        elevation: 6,
    },
    text: {
        fontSize: 16,
        letterSpacing: 0.2,
        fontFamily: CustomeFonts.FunnelDisplay_SemiBold,
    },
});
