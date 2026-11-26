import 'expo-sqlite/localStorage/install';

import { isLoaded, loadAsync } from 'expo-font';
import { createContext, use, useCallback, useState, type PropsWithChildren } from 'react';

import { DEFAULT_THEME, Themes, type ThemeName } from '@/constants/theme';

// Fica salvo só neste celular: cada amigo escolhe o seu
const STORAGE_KEY = 'bora-treinar.tema';

function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(Themes, value);
}

/** Leitura síncrona, pra primeira tela já abrir no tema certo (sem piscar) */
function readStoredTheme(): ThemeName {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isThemeName(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

type ThemePreference = {
  themeName: ThemeName;
  setThemeName: (name: ThemeName) => void;
  /** fontes de tema já carregadas (até carregar, os títulos usam a fonte do sistema) */
  loadedFonts: ReadonlySet<string>;
  loadThemeFonts: (names: ThemeName[]) => void;
};

const ThemePreferenceContext = createContext<ThemePreference>({
  themeName: DEFAULT_THEME,
  setThemeName: () => {},
  loadedFonts: new Set(),
  loadThemeFonts: () => {},
});

export function ThemePreferenceProvider({ children }: PropsWithChildren) {
  const [themeName, setThemeState] = useState(readStoredTheme);
  const [loadedFonts, setLoadedFonts] = useState<ReadonlySet<string>>(() => new Set());

  function setThemeName(name: ThemeName) {
    setThemeState(name);
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, name);
    } catch {
      // sem armazenamento: vale só até fechar o app
    }
  }

  const loadThemeFonts = useCallback((names: ThemeName[]) => {
    for (const name of names) {
      const typography = Themes[name].typography;
      if (!typography) continue;
      const markLoaded = () =>
        setLoadedFonts((current) =>
          current.has(typography.family) ? current : new Set(current).add(typography.family)
        );
      if (isLoaded(typography.family)) {
        markLoaded();
        continue;
      }
      loadAsync({ [typography.family]: typography.asset })
        .then(markLoaded)
        .catch(() => {
          // sem a fonte: o tema funciona com a fonte do sistema
        });
    }
  }, []);

  return (
    <ThemePreferenceContext value={{ themeName, setThemeName, loadedFonts, loadThemeFonts }}>
      {children}
    </ThemePreferenceContext>
  );
}

export function useThemePreference() {
  return use(ThemePreferenceContext);
}
