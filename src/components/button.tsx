import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useHeadingStyle, useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  icon?: ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  style,
}: Props) {
  const theme = useTheme();
  const { brand } = useGradients();
  // botões usam a fonte de título do tema (Lava em caixa alta, Retrô pixelado...)
  const themedLabel = useHeadingStyle(size === 'sm' ? styles.labelSmallBase : styles.labelBase);
  const palette = {
    primary: { bg: theme.tint, fg: theme.onTint },
    secondary: { bg: theme.backgroundElement, fg: theme.text },
    ghost: { bg: 'transparent', fg: theme.tint },
    danger: { bg: 'transparent', fg: theme.danger },
  }[variant];
  const inactive = disabled || loading;
  const glow = variant === 'primary' && !inactive && theme.glow !== 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' && styles.small,
        {
          backgroundColor: palette.bg,
          opacity: inactive ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed && !inactive ? 0.97 : 1 }],
        },
        // principal: gradiente do tema (tint → accent); secundário: contorno discreto
        variant === 'primary' && { backgroundImage: brand },
        variant === 'secondary' && { borderWidth: 1, borderColor: theme.cardBorder },
        glow && { boxShadow: `0px 6px 20px -4px ${theme.glow}` },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 20} color={palette.fg} />}
          <Text style={[styles.label, size === 'sm' && styles.labelSmall, themedLabel, { color: palette.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  small: {
    minHeight: 38,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  label: {
    fontSize: 16,
    fontWeight: 700,
  },
  labelSmall: {
    fontSize: 14,
  },
  labelBase: {
    fontSize: 16,
  },
  labelSmallBase: {
    fontSize: 14,
  },
});
