import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title?: string;
  subtitle?: string;
  /** mostra a seta de voltar (padrão: true) */
  back?: boolean;
  right?: ReactNode;
};

/** Cabeçalho das telas internas, já com o espaço da barra de status */
export function ScreenHeader({ title, subtitle, back = true, right }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + Spacing.two, backgroundColor: theme.background, borderColor: theme.border },
      ]}>
      {back && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          hitSlop={12}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.side}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Pressable>
      )}
      <View style={styles.titles}>
        {title && (
          <ThemedText type="heading" numberOfLines={1}>
            {title}
          </ThemedText>
        )}
        {subtitle && (
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        )}
      </View>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

export function HeaderIconButton({
  icon,
  onPress,
  label,
  color,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  label: string;
  color?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={12} onPress={onPress}>
      <Ionicons name={icon} size={24} color={color ?? theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two + Spacing.one,
    gap: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: {
    minWidth: 32,
    minHeight: 32,
    justifyContent: 'center',
  },
  right: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.three,
  },
  titles: {
    flex: 1,
  },
});
