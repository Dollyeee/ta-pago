// No navegador o Alert.alert do React Native não faz nada e o Share.share falha onde não existe
// navigator.share. Aqui os dois ganham versão web: o Alert vira um diálogo com o visual do tema
// e o compartilhar cai pra copiar o texto. Basta montar <WebDialogs /> uma vez no layout raiz.
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, Share, StyleSheet, View, type AlertButton } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Dialog = { id: number; title: string; message?: string; buttons: AlertButton[] };

let queue: Dialog[] = [];
let nextId = 1;
const listeners = new Set<(dialogs: Dialog[]) => void>();

function setQueue(next: Dialog[]) {
  queue = next;
  listeners.forEach((listener) => listener(queue));
}

Alert.alert = (title, message, buttons) => {
  const list: AlertButton[] = buttons?.length ? [...buttons] : [{ text: 'OK' }];
  setQueue([...queue, { id: nextId++, title: title ?? '', message: message ?? undefined, buttons: list }]);
};

const browserShare = Share.share.bind(Share);
Share.share = async (content, options) => {
  if (typeof navigator.share === 'function') {
    try {
      return await browserShare(content, options);
    } catch (e) {
      // a pessoa fechou a janela de compartilhar
      if (e instanceof Error && e.name === 'AbortError') return { action: Share.dismissedAction, activityType: undefined };
    }
  }
  const text = ('message' in content && content.message) || ('url' in content && content.url) || '';
  await navigator.clipboard.writeText(text);
  Alert.alert('Copiado ✅', 'Tá na área de transferência. É só colar no grupo da galera.');
  return { action: Share.sharedAction, activityType: undefined };
};

export function WebDialogs() {
  const theme = useTheme();
  const [dialogs, setDialogs] = useState(queue);

  useEffect(() => {
    listeners.add(setDialogs);
    return () => {
      listeners.delete(setDialogs);
    };
  }, []);

  const dialog = dialogs[0];
  if (!dialog) return null;

  function close(button?: AlertButton) {
    setQueue(queue.filter((d) => d.id !== dialog.id));
    button?.onPress?.();
  }

  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  const stacked = dialog.buttons.length > 2;
  // em linha o "Cancelar" fica à esquerda; empilhado ele vai pro fim, como no celular
  const buttons = cancel
    ? stacked
      ? [...dialog.buttons.filter((b) => b !== cancel), cancel]
      : [cancel, ...dialog.buttons.filter((b) => b !== cancel)]
    : dialog.buttons;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => close(cancel)}>
      {/* fundo do tema (#RRGGBB) com 85% de opacidade */}
      <View style={[styles.backdrop, { backgroundColor: `${theme.background}D9` }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Fechar"
          onPress={() => {
            if (cancel) close(cancel);
            else if (dialog.buttons.length === 1 && !dialog.buttons[0].onPress) close();
          }}
        />
        <View
          accessibilityRole="alert"
          style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
          <ThemedText type="smallBold" style={styles.title}>
            {dialog.title}
          </ThemedText>
          {!!dialog.message && <ThemedText themeColor="textSecondary">{dialog.message}</ThemedText>}
          <View style={stacked ? styles.stack : styles.row}>
            {buttons.map((button, i) => {
              const color =
                button.style === 'destructive'
                  ? theme.danger
                  : button.style === 'cancel'
                    ? theme.textSecondary
                    : theme.tint;
              return (
                <Pressable
                  key={`${button.text}-${i}`}
                  accessibilityRole="button"
                  onPress={() => close(button)}
                  style={({ pressed, hovered }) => [
                    styles.button,
                    stacked && styles.buttonStacked,
                    (pressed || hovered) && { backgroundColor: theme.backgroundSelected },
                  ]}>
                  <ThemedText type="smallBold" style={{ color }}>
                    {button.text ?? 'OK'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    gap: Spacing.two,
    padding: Spacing.four,
    paddingBottom: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  title: {
    fontSize: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  stack: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radius.md,
  },
  buttonStacked: {
    alignItems: 'center',
  },
});
