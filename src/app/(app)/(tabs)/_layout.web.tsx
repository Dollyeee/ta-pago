// Abas do web app (iPhone e navegador). No celular as abas são nativas (_layout.tsx); no web as
// NativeTabs viram abas no topo, por cima dos títulos, então aqui a barra é própria e fica embaixo,
// com o mesmo jeitão da do Android (pílula atrás do ícone da aba ativa).
import Ionicons from '@expo/vector-icons/Ionicons';
import { TabList, TabSlot, Tabs, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs style={styles.flex}>
      <TabSlot style={styles.flex} />
      <TabList
        style={[
          styles.bar,
          { backgroundColor: theme.background, borderColor: theme.border, paddingBottom: insets.bottom + Spacing.two },
        ]}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="trophy" label="Desafios" />
        </TabTrigger>
        <TabTrigger name="feed" href="/feed" asChild>
          <TabButton icon="flame" label="Feed" />
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton icon="person" label="Perfil" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & { icon: IconName; label: string };

function TabButton({ icon, label, isFocused, ref, ...props }: TabButtonProps) {
  const theme = useTheme();
  const color = isFocused ? theme.tint : theme.textSecondary;
  return (
    <Pressable
      {...props}
      // o tipo do ref no expo-router/ui é o da View antiga; o elemento é o mesmo
      ref={ref as ComponentProps<typeof Pressable>['ref']}
      accessibilityRole="tab" accessibilityLabel={label} style={styles.tab}>
      <View style={[styles.pill, isFocused && { backgroundColor: theme.tintSoft }]}>
        <Ionicons name={isFocused ? icon : (`${icon}-outline` as IconName)} size={22} color={color} />
      </View>
      <ThemedText type="caption" style={{ color }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  pill: {
    width: 60,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
