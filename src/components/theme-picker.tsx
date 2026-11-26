import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, THEME_ORDER, Themes } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { headingStyle, useTheme } from '@/hooks/use-theme';
import { useThemePreference } from '@/providers/theme-preference';

/** Grade com a prévia de cada tema de THEME_ORDER; a escolha fica salva neste celular */
export function ThemePicker() {
  const theme = useTheme();
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { themeName, setThemeName, loadedFonts, loadThemeFonts } = useThemePreference();

  // carrega as fontes de todos os temas pra prévia mostrar cada um do jeito certo
  useEffect(() => {
    loadThemeFonts(THEME_ORDER);
  }, [loadThemeFonts]);

  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {THEME_ORDER.map((name) => {
        const definition = Themes[name];
        const palette = definition[definition.forceScheme ?? system];
        const typography =
          definition.typography && loadedFonts.has(definition.typography.family) ? definition.typography : null;
        const active = name === themeName;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={`Tema ${definition.label}`}
            accessibilityState={{ selected: active }}
            onPress={() => setThemeName(name)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: palette.background,
                borderColor: active ? theme.tint : palette.border,
                borderWidth: active ? 2 : 1,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <Text
              numberOfLines={1}
              style={[styles.label, { color: palette.text }, headingStyle(typography, styles.label)]}>
              {definition.label}
            </Text>
            <View style={styles.row}>
              <View style={styles.swatch}>
                {definition.swatch.map((color, index) => (
                  <View
                    key={index}
                    style={[
                      styles.dot,
                      { backgroundColor: color, borderColor: palette.background, marginLeft: index ? -6 : 0 },
                    ]}
                  />
                ))}
              </View>
              <View style={[styles.pill, { backgroundColor: palette.tint }]}>
                <Text style={[styles.pillText, { color: palette.onTint }, headingStyle(typography, styles.pillText)]}>
                  Aa
                </Text>
              </View>
            </View>
            {active && (
              <View style={[styles.check, { backgroundColor: theme.tint }]}>
                <Ionicons name="checkmark" size={14} color={theme.onTint} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.md,
  },
  label: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: 700,
    paddingRight: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  swatch: {
    flexDirection: 'row',
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  pill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  pillText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 700,
  },
  check: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
