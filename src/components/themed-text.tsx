import { StyleSheet, Text, type TextProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { headingStyle, useResolvedTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'subtitle' | 'heading' | 'small' | 'smallBold' | 'caption' | 'link';
  themeColor?: ThemeColor;
};

/** Tipos que usam a fonte de título do tema (o resto fica na fonte do sistema, pra ler bem) */
const HEADING_TYPES = new Set(['title', 'subtitle', 'heading']);

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const { palette, typography } = useResolvedTheme();
  const color = palette[themeColor ?? (type === 'link' ? 'tint' : 'text')];
  const themed = HEADING_TYPES.has(type) ? headingStyle(typography, styles[type]) : null;

  return <Text style={[{ color }, styles[type], themed, style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 400,
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: 800,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
  },
  heading: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 700,
  },
  small: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: 400,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: 700,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 500,
  },
  link: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 700,
  },
});
