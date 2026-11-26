import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

/**
 * Faixa com a cor de fundo atrás do relógio/bateria. Vai por último na tela,
 * por cima da lista, pra o conteúdo rolado não passar por baixo da barra de status.
 */
export function StatusBarScrim() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: insets.top,
        backgroundColor: theme.background,
        pointerEvents: 'none',
      }}
    />
  );
}
