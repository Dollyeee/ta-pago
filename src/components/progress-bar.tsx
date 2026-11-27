import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useGradients, useTheme } from '@/hooks/use-theme';

/** Barra de progresso com o gradiente do tema. `value` vai de 0 a 1. */
export function ProgressBar({ value, height = 6, style }: { value: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const { brand } = useGradients();
  const percent = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={[styles.track, { height, borderRadius: height / 2, backgroundColor: theme.backgroundSelected }, style]}>
      <View
        style={[
          styles.fill,
          { width: `${percent}%`, borderRadius: height / 2, backgroundColor: theme.tint, backgroundImage: brand },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
