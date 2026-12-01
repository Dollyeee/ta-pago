import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/empty-state';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { friendlyError, sendMessage } from '@/lib/api';
import { formatTime, timeAgo } from '@/lib/dates';
import type { Message } from '@/lib/types';

type Props = {
  challengeId: string;
  userId: string;
  /** da mais nova pra mais antiga */
  messages: Message[];
  onSent: () => void;
};

export function ChallengeChat({ challengeId, userId, messages, onSent }: Props) {
  const theme = useTheme();
  const { brand } = useGradients();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  async function send() {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      await sendMessage(challengeId, content);
      setText('');
      onSent();
    } catch (e) {
      Alert.alert('Mensagem não enviada', friendlyError(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={styles.flex}>
      {/* Fora da lista: dentro de uma FlatList invertida o aviso de vazio aparece de ponta-cabeça */}
      {messages.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState emoji="💬" title="Chat tá parado" message="Manda a primeira e começa a resenha." />
        </View>
      ) : (
        <FlatList
          inverted
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item, index }) => {
            if (item.kind === 'nudge') {
              const author = item.user_id === userId ? 'Você' : (item.author?.display_name ?? 'Alguém');
              const target = item.target_id === userId ? 'você' : (item.target?.display_name ?? 'alguém');
              return (
                <View style={[styles.nudge, { backgroundColor: theme.tintSoft, borderColor: theme.tint }]}>
                  <ThemedText type="caption" style={styles.nudgeText}>
                    👉 <ThemedText type="caption" style={styles.bold}>{author}</ThemedText> cobrou{' '}
                    <ThemedText type="caption" style={styles.bold}>{target}</ThemedText>:{' '}
                  {/* cobranças novas trazem uma frase sorteada pelo banco; as antigas só tinham 👉 */}
                  {item.content && item.content !== '👉' ? `“${item.content}”` : 'paga o treino!'} ·{' '}
                    {formatTime(item.created_at)}
                  </ThemedText>
                </View>
              );
            }
            const mine = item.user_id === userId;
            // a lista é invertida: a mensagem "anterior" na tela é a próxima do array
            const previous = messages[index + 1];
            const grouped = previous?.kind === 'text' && previous.user_id === item.user_id;
            return (
              <View style={[styles.row, mine && styles.rowMine, !grouped && styles.rowGap]}>
                {!mine && (
                  <Pressable
                    style={styles.avatarSlot}
                    disabled={grouped}
                    accessibilityLabel={`Perfil de ${item.author?.display_name ?? 'alguém'}`}
                    onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.user_id } })}>
                    {!grouped && (
                      <Avatar name={item.author?.display_name ?? '?'} path={item.author?.avatar_path} size={30} />
                    )}
                  </Pressable>
                )}
                <View
                  style={[
                    styles.bubble,
                    mine
                      ? { backgroundColor: theme.tint, backgroundImage: brand }
                      : { backgroundColor: theme.backgroundElement },
                    mine ? styles.bubbleMine : styles.bubbleOther,
                  ]}>
                  {!mine && !grouped && (
                    <ThemedText type="caption" themeColor="tint">
                      {item.author?.display_name}
                    </ThemedText>
                  )}
                  <ThemedText style={{ color: mine ? theme.onTint : theme.text }}>{item.content}</ThemedText>
                  <ThemedText
                    type="caption"
                    style={[styles.time, { color: mine ? theme.onTint : theme.textSecondary }]}>
                    {timeAgo(item.created_at) === 'agora' ? 'agora' : formatTime(item.created_at)}
                  </ThemedText>
                </View>
              </View>
            );
          }}
        />
      )}
      <View
        style={[
          styles.inputBar,
          { borderColor: theme.border, paddingBottom: insets.bottom + Spacing.two, backgroundColor: theme.background },
        ]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Mensagem"
          placeholderTextColor={theme.textSecondary}
          multiline
          maxLength={1000}
          style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar"
          onPress={send}
          disabled={!text.trim() || sending}
          style={[styles.send, { backgroundColor: theme.tint, opacity: !text.trim() || sending ? 0.4 : 1 }]}>
          <Ionicons name="arrow-up" size={22} color={theme.onTint} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    padding: Spacing.three,
    flexGrow: 1,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    marginTop: 3,
  },
  rowGap: {
    marginTop: Spacing.three,
  },
  rowMine: {
    justifyContent: 'flex-end',
  },
  avatarSlot: {
    width: 30,
  },
  nudge: {
    alignSelf: 'center',
    marginTop: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
    maxWidth: '92%',
  },
  nudgeText: {
    textAlign: 'center',
  },
  bold: {
    fontWeight: 700,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.lg,
  },
  bubbleMine: {
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    borderBottomLeftRadius: 4,
  },
  time: {
    alignSelf: 'flex-end',
    fontSize: 10,
    opacity: 0.8,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    borderRadius: 21,
    paddingHorizontal: Spacing.three,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 16,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
