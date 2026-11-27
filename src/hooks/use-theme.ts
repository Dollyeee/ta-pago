import type { TextStyle } from 'react-native';

import { Themes, type Palette, type ThemeName, type ThemeTypography } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemePreference } from '@/providers/theme-preference';

export type ResolvedTheme = {
  name: ThemeName;
  scheme: 'light' | 'dark';
  palette: Palette;
  /** null enquanto a fonte do tema não carregou (ou se o tema usa a do sistema) */
  typography: ThemeTypography | null;
};

/** Tema escolhido no Perfil + modo claro/escuro do celular (se o tema não forçar um) */
export function useResolvedTheme(): ResolvedTheme {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { themeName, loadedFonts } = useThemePreference();
  const definition = Themes[themeName];
  const scheme = definition.forceScheme ?? system;
  const typography =
    definition.typography && loadedFonts.has(definition.typography.family) ? definition.typography : null;
  return { name: themeName, scheme, palette: definition[scheme], typography };
}

export function useTheme(): Palette {
  return useResolvedTheme().palette;
}

/**
 * Gradientes do tema, pra usar em `backgroundImage` (o React Native desenha nativo, sem biblioteca).
 * Sempre junto com um backgroundColor de reserva, pro caso de o gradiente não ser desenhado.
 */
export function gradients(palette: Palette) {
  return {
    /** botão principal, barras de progresso, pódio */
    brand: `linear-gradient(135deg, ${palette.tint}, ${palette.accent})`,
    /** cartões de destaque: cor do tema bem suave caindo pro fundo do cartão */
    soft: `linear-gradient(160deg, ${palette.tintSoft} 0%, ${palette.backgroundElement} 70%)`,
    /** brilho no alto dos cabeçalhos */
    glow: `radial-gradient(circle at 50% 0%, ${palette.tintSoft} 0%, ${palette.background} 70%)`,
  };
}

export function useGradients() {
  return gradients(useTheme());
}

/**
 * Estilo de título do tema (fonte, caixa alta, espaçamento), aplicado por cima do estilo base.
 * A fonte já vem no peso certo, então o fontWeight volta pro normal (no Android, peso + fonte
 * customizada pode fazer cair na fonte do sistema).
 */
export function headingStyle(typography: ThemeTypography | null, base: TextStyle): TextStyle | null {
  if (!typography) return null;
  const scale = typography.scale ?? 1;
  return {
    fontFamily: typography.family,
    fontWeight: 'normal',
    textTransform: typography.transform,
    letterSpacing: typography.letterSpacing ?? base.letterSpacing,
    fontSize: base.fontSize ? base.fontSize * scale : undefined,
    lineHeight: base.lineHeight ? base.lineHeight * scale : undefined,
  };
}

export function useHeadingStyle(base: TextStyle): TextStyle | null {
  return headingStyle(useResolvedTheme().typography, base);
}
