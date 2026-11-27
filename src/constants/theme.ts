import { Platform } from 'react-native';

/** Cores que toda tela usa. Todo tema precisa definir todas. */
export type Palette = {
  text: string;
  textSecondary: string;
  background: string;
  backgroundElement: string;
  backgroundSelected: string;
  border: string;
  /** Borda dos cartões ('transparent' = sem borda) */
  cardBorder: string;
  tint: string;
  /** Segunda cor dos gradientes (botão principal, destaques): tint → accent. O onTint precisa ler bem nas duas. */
  accent: string;
  tintSoft: string;
  onTint: string;
  danger: string;
  success: string;
  /** Brilho em volta do botão principal ('transparent' = sem brilho) */
  glow: string;
};
export type ThemeColor = keyof Palette;

/** Fonte dos títulos e botões (o texto corrido continua na fonte do sistema, pra ler bem) */
export type ThemeTypography = {
  /** nome com que a fonte é registrada no expo-font */
  family: string;
  /** require() do arquivo .ttf (só o peso usado, pra não pesar a atualização) */
  asset: number;
  transform?: 'uppercase';
  letterSpacing?: number;
  /** fontes que desenham menor (ex.: pixel) ficam maiores */
  scale?: number;
};

export type ThemeDefinition = {
  /** Nome que aparece em Perfil › Tema */
  label: string;
  typography?: ThemeTypography;
  /** Três cores pra bolinha de prévia no seletor */
  swatch: [string, string, string];
  /** Se definido, o tema ignora o modo claro/escuro do celular */
  forceScheme?: 'light' | 'dark';
  light: Palette;
  dark: Palette;
};

// Roxo neon do tema escuro do Windows (destaque #9D4DFF), com rosa e ciano nos detalhes
const cyberpunk: Palette = {
  text: '#ECE6F5',
  textSecondary: '#A497BD',
  background: '#0D0A14',
  backgroundElement: '#171126',
  backgroundSelected: '#251A3E',
  border: '#33264F',
  cardBorder: '#3B2A63',
  tint: '#9D4DFF',
  accent: '#FF4D9D',
  tintSoft: '#2A1650',
  onTint: '#FFFFFF',
  danger: '#FF4D9D',
  success: '#3DF5FF',
  glow: 'rgba(157, 77, 255, 0.55)',
};

/**
 * Pra criar um tema novo: adicione o nome em ThemeName, a definição em Themes
 * e a posição em THEME_ORDER. O seletor do Perfil mostra sozinho.
 */
export type ThemeName =
  | 'cyberpunk'
  | 'laranja'
  | 'hacker'
  | 'oceano'
  | 'sakura'
  | 'grafite'
  | 'floresta'
  | 'por-do-sol'
  | 'gelo'
  | 'lava'
  | 'ouro'
  | 'menta'
  | 'retro';

// ---------------------------------------------------------------------
// Temas completos (cores + fonte dos títulos)
// ---------------------------------------------------------------------

// Mata fechada à noite: verde-folha e dourado de sol entre as árvores
const floresta: Palette = {
  text: '#E6F2EA',
  textSecondary: '#9DB8A6',
  background: '#0B1510',
  backgroundElement: '#13221A',
  backgroundSelected: '#1C3326',
  border: '#24402F',
  cardBorder: '#2A4A36',
  tint: '#7FD48A',
  accent: '#E8C468',
  tintSoft: '#1A3A24',
  onTint: '#0B1510',
  danger: '#FF7A6B',
  success: '#E8C468',
  glow: 'rgba(127, 212, 138, 0.35)',
};

// Céu de fim de tarde: laranja, rosa e amarelo sobre ameixa escuro
const porDoSol: Palette = {
  text: '#FFEDE4',
  textSecondary: '#C9A3A0',
  background: '#1A0F1C',
  backgroundElement: '#261527',
  backgroundSelected: '#352034',
  border: '#43283F',
  cardBorder: '#5A2E4A',
  tint: '#FF7A45',
  accent: '#FF4D8D',
  tintSoft: '#3A1E22',
  onTint: '#1A0F1C',
  danger: '#FF4D6D',
  success: '#FFC94D',
  glow: 'rgba(255, 122, 69, 0.45)',
};

// Claro e frio: branco-gelo com azul glaciar
const gelo: Palette = {
  text: '#0F2233',
  textSecondary: '#5B7489',
  background: '#F4F9FD',
  backgroundElement: '#E6F1F9',
  backgroundSelected: '#D3E6F3',
  border: '#C9DFEE',
  cardBorder: '#D6E8F5',
  tint: '#1F8FE0',
  accent: '#3B5BDB',
  tintSoft: '#DCEEFC',
  onTint: '#FFFFFF',
  danger: '#E0435A',
  success: '#14A38B',
  glow: 'transparent',
};

// Academia raiz: preto, vermelho-lava e títulos de pôster
const lava: Palette = {
  text: '#F7EDE8',
  textSecondary: '#B39A90',
  background: '#0D0807',
  backgroundElement: '#1A100D',
  backgroundSelected: '#2A1712',
  border: '#3A1F17',
  cardBorder: '#4A2418',
  tint: '#FF4D1A',
  accent: '#FFB020',
  tintSoft: '#3A140A',
  onTint: '#140805',
  danger: '#FF5C8A',
  success: '#FFB020',
  glow: 'rgba(255, 77, 26, 0.5)',
};

// Premium: preto fosco e dourado, títulos com serifa
const ouro: Palette = {
  text: '#F5EFE1',
  textSecondary: '#B5A98C',
  background: '#0C0B08',
  backgroundElement: '#17150F',
  backgroundSelected: '#242016',
  border: '#332D1E',
  cardBorder: '#4A3F22',
  tint: '#D4AF37',
  accent: '#F2D98C',
  tintSoft: '#2E2712',
  onTint: '#0C0B08',
  danger: '#E5675B',
  success: '#9BD18B',
  glow: 'rgba(212, 175, 55, 0.35)',
};

// Leve e fresco: verde-menta com laranja-pêssego, fonte arredondada
const menta: Palette = {
  text: '#12352B',
  textSecondary: '#5E8478',
  background: '#F5FCF9',
  backgroundElement: '#E7F6F0',
  backgroundSelected: '#D2EEE3',
  border: '#CBE9DD',
  cardBorder: '#D5EEE5',
  tint: '#0E9F7E',
  accent: '#0B7FA6',
  tintSoft: '#D7F5EC',
  onTint: '#FFFFFF',
  danger: '#E0525E',
  success: '#F2A93B',
  glow: 'transparent',
};

// Fliperama de papel: creme, vermelho e verde-água com fonte pixelada
const retro: Palette = {
  text: '#2B2118',
  textSecondary: '#7A6A58',
  background: '#F4ECD8',
  backgroundElement: '#EADFC4',
  backgroundSelected: '#DFD0AE',
  border: '#D6C6A2',
  cardBorder: '#CDBB94',
  tint: '#D7263D',
  accent: '#F46036',
  tintSoft: '#F5D3C9',
  onTint: '#FFF8EC',
  danger: '#8E1B2C',
  success: '#1B998B',
  glow: 'transparent',
};

const hacker: Palette = {
  text: '#D7FFE4',
  textSecondary: '#7FB894',
  background: '#050A07',
  backgroundElement: '#0C1610',
  backgroundSelected: '#14261B',
  border: '#1D3A28',
  cardBorder: '#1F4A30',
  tint: '#39FF88',
  accent: '#2EE6D6',
  tintSoft: '#0F2E1C',
  onTint: '#03140A',
  danger: '#FF4D6D',
  success: '#B6FF3B',
  glow: 'rgba(57, 255, 136, 0.45)',
};

const oceano: Palette = {
  text: '#E3F4FF',
  textSecondary: '#8FB3C9',
  background: '#06121F',
  backgroundElement: '#0D1E30',
  backgroundSelected: '#16304A',
  border: '#1F3A57',
  cardBorder: '#21476B',
  tint: '#2EC5FF',
  accent: '#5B7CFF',
  tintSoft: '#0C2B42',
  onTint: '#03131F',
  danger: '#FF6B81',
  success: '#3DF2C0',
  glow: 'rgba(46, 197, 255, 0.45)',
};

const sakura: Palette = {
  text: '#3A1F2B',
  textSecondary: '#8A6273',
  background: '#FFF7FA',
  backgroundElement: '#FDE8EF',
  backgroundSelected: '#F8D3E0',
  border: '#F3C6D6',
  cardBorder: '#F6CFDD',
  tint: '#E84A8A',
  accent: '#B84DE0',
  tintSoft: '#FFE0EC',
  onTint: '#FFFFFF',
  danger: '#D93A4A',
  success: '#2E9E6B',
  glow: 'transparent',
};

// Fonte de título padrão (a mesma do site) pros temas que não têm uma própria
const outfit: ThemeTypography = {
  family: 'Outfit_700Bold',
  asset: require('@expo-google-fonts/outfit/700Bold/Outfit_700Bold.ttf'),
  letterSpacing: -0.3,
};

const darkOnly = (palette: Palette) => ({ forceScheme: 'dark' as const, light: palette, dark: palette });
const lightOnly = (palette: Palette) => ({ forceScheme: 'light' as const, light: palette, dark: palette });

export const Themes: Record<ThemeName, ThemeDefinition> = {
  cyberpunk: {
    label: 'Cyberpunk',
    typography: outfit,
    swatch: ['#9D4DFF', '#FF4D9D', '#3DF5FF'],
    forceScheme: 'dark',
    light: cyberpunk,
    dark: cyberpunk,
  },
  laranja: {
    label: 'Laranja',
    typography: outfit,
    swatch: ['#FF5A1F', '#FFE9E0', '#111113'],
    light: {
      text: '#111113',
      textSecondary: '#62636C',
      background: '#FFFFFF',
      backgroundElement: '#F2F2F5',
      backgroundSelected: '#E3E3E8',
      border: '#E2E2E7',
      cardBorder: 'transparent',
      tint: '#FF5A1F',
      accent: '#E8341C',
      tintSoft: '#FFE9E0',
      onTint: '#FFFFFF',
      danger: '#E5484D',
      success: '#2BA471',
      glow: 'transparent',
    },
    dark: {
      text: '#F4F4F6',
      textSecondary: '#A1A2AB',
      background: '#0C0C0E',
      backgroundElement: '#1B1B1F',
      backgroundSelected: '#2A2A30',
      border: '#2A2A30',
      cardBorder: 'transparent',
      tint: '#FF6A33',
      accent: '#FF3D2E',
      tintSoft: '#3A1D12',
      onTint: '#FFFFFF',
      danger: '#FF6369',
      success: '#3DD68C',
      glow: 'transparent',
    },
  },
  hacker: {
    label: 'Hacker',
    typography: {
      family: 'JetBrainsMono_700Bold',
      asset: require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf'),
      letterSpacing: -0.5,
      scale: 0.95,
    },
    swatch: ['#39FF88', '#B6FF3B', '#050A07'],
    forceScheme: 'dark',
    light: hacker,
    dark: hacker,
  },
  oceano: {
    label: 'Oceano',
    typography: outfit,
    swatch: ['#2EC5FF', '#3DF2C0', '#06121F'],
    forceScheme: 'dark',
    light: oceano,
    dark: oceano,
  },
  sakura: {
    label: 'Sakura',
    typography: outfit,
    swatch: ['#E84A8A', '#FDE8EF', '#3A1F2B'],
    forceScheme: 'light',
    light: sakura,
    dark: sakura,
  },
  grafite: {
    label: 'Grafite',
    typography: outfit,
    swatch: ['#111111', '#9A9A9A', '#F2F2F2'],
    light: {
      text: '#111111',
      textSecondary: '#666666',
      background: '#FAFAFA',
      backgroundElement: '#EFEFEF',
      backgroundSelected: '#E2E2E2',
      border: '#DDDDDD',
      cardBorder: 'transparent',
      tint: '#111111',
      accent: '#3D3D3D',
      tintSoft: '#E6E6E6',
      onTint: '#FFFFFF',
      danger: '#D64545',
      success: '#2F9E62',
      glow: 'transparent',
    },
    dark: {
      text: '#F2F2F2',
      textSecondary: '#9A9A9A',
      background: '#0B0B0B',
      backgroundElement: '#181818',
      backgroundSelected: '#262626',
      border: '#2A2A2A',
      cardBorder: 'transparent',
      tint: '#F2F2F2',
      accent: '#B8B8B8',
      tintSoft: '#2A2A2A',
      onTint: '#0B0B0B',
      danger: '#FF6B6B',
      success: '#4ADE80',
      glow: 'transparent',
    },
  },
  floresta: {
    label: 'Floresta',
    swatch: ['#7FD48A', '#E8C468', '#0B1510'],
    typography: { family: 'Bitter_700Bold', asset: require('@expo-google-fonts/bitter/700Bold/Bitter_700Bold.ttf') },
    ...darkOnly(floresta),
  },
  'por-do-sol': {
    label: 'Pôr do Sol',
    swatch: ['#FF7A45', '#FF4D6D', '#FFC94D'],
    typography: {
      family: 'Righteous_400Regular',
      asset: require('@expo-google-fonts/righteous/400Regular/Righteous_400Regular.ttf'),
    },
    ...darkOnly(porDoSol),
  },
  gelo: {
    label: 'Gelo',
    swatch: ['#1F8FE0', '#E6F1F9', '#0F2233'],
    typography: { family: 'Exo2_700Bold', asset: require('@expo-google-fonts/exo-2/700Bold/Exo2_700Bold.ttf') },
    ...lightOnly(gelo),
  },
  lava: {
    label: 'Lava',
    swatch: ['#FF4D1A', '#FFB020', '#0D0807'],
    typography: {
      family: 'BebasNeue_400Regular',
      asset: require('@expo-google-fonts/bebas-neue/400Regular/BebasNeue_400Regular.ttf'),
      transform: 'uppercase',
      letterSpacing: 1,
      scale: 1.15,
    },
    ...darkOnly(lava),
  },
  ouro: {
    label: 'Ouro',
    swatch: ['#D4AF37', '#F5EFE1', '#0C0B08'],
    typography: {
      family: 'PlayfairDisplay_700Bold',
      asset: require('@expo-google-fonts/playfair-display/700Bold/PlayfairDisplay_700Bold.ttf'),
    },
    ...darkOnly(ouro),
  },
  menta: {
    label: 'Menta',
    swatch: ['#0E9F7E', '#F2A93B', '#F5FCF9'],
    typography: {
      family: 'Nunito_800ExtraBold',
      asset: require('@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf'),
    },
    ...lightOnly(menta),
  },
  retro: {
    label: 'Retrô',
    swatch: ['#D7263D', '#1B998B', '#F4ECD8'],
    typography: {
      family: 'VT323_400Regular',
      asset: require('@expo-google-fonts/vt323/400Regular/VT323_400Regular.ttf'),
      transform: 'uppercase',
      letterSpacing: 0.5,
      scale: 1.35,
    },
    ...lightOnly(retro),
  },
};

export const THEME_ORDER: ThemeName[] = [
  'cyberpunk',
  'laranja',
  'hacker',
  'oceano',
  'sakura',
  'grafite',
  'floresta',
  'por-do-sol',
  'gelo',
  'lava',
  'ouro',
  'menta',
  'retro',
];
export const DEFAULT_THEME: ThemeName = 'cyberpunk';

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', rounded: 'normal', mono: 'monospace' },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const MaxContentWidth = 640;
