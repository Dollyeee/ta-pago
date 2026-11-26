import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { CheckinCard, withToggledReaction } from '@/components/checkin-card';
import { EmptyState } from '@/components/empty-state';
import { HeaderIconButton, ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useRealtime } from '@/hooks/use-realtime';
import { useTheme } from '@/hooks/use-theme';
import {
  addComment,
  deleteCheckin,
  deleteComment,
  fetchCheckin,
  fetchComments,
  friendlyError,
  toggleReaction,
} from '@/lib/api';
import { timeAgo } from '@/lib/dates';
import type { Comment, FeedItem } from '@/lib/types';
import { useUserId } from '@/providers/session';

export default function CheckinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<FeedItem | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [checkin, list] = await Promise.all([fetchCheckin(id), fetchComments(id)]);
      setItem(checkin);
      setComments(list);
    } catch {
      setItem((current) => current ?? null);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useRealtime(
    `checkin-${id}`,
    [
      { table: 'comments', filter: `checkin_id=eq.${id}` },
      { table: 'reactions', filter: `checkin_id=eq.${id}` },
      { table: 'checkins', filter: `id=eq.${id}` },
    ],
    load
  );

  async function onToggleReaction(target: FeedItem, emoji: string) {
    const active = target.reactions.some((r) => r.emoji === emoji && r.user_id === userId);
    setItem((current) => (current ? withToggledReaction([current], target.id, userId, emoji)[0] : current));
    try {
      await toggleReaction(target.id, userId, emoji, active);
    } catch (e) {
      Alert.alert('Não deu pra reagir', friendlyError(e));
      load();
    }
  }

  async function send() {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      await addComment(id, content);
      setText('');
      load();
    } catch (e) {
      Alert.alert('Comentário não foi', friendlyError(e));
    } finally {
      setSending(false);
    }
  }

  function confirmDeleteComment(comment: Comment) {
    if (comment.user_id !== userId) return;
    Alert.alert('Apagar comentário?', comment.content, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteComment(comment.id);
            load();
          } catch (e) {
            Alert.alert('Erro', friendlyError(e));
          }
        },
      },
    ]);
  }

  function confirmDelete() {
    if (!item) return;
    Alert.alert('Apagar esse treino?', 'Ele sai de todos os desafios e os pontos somem junto.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCheckin(item);
            router.back();
          } catch (e) {
            Alert.alert('Erro', friendlyError(e));
          }
        },
      },
    ]);
  }

  if (item === undefined) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader title="Treino" />
        <ActivityIndicator style={styles.loading} color={theme.tint} />
      </View>
    );
  }

  if (item === null) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader title="Treino" />
        <EmptyState emoji="🫥" title="Esse treino foi apagado" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Treino"
        subtitle={item.challenge_names.join(', ')}
        right={
          item.user_id === userId ? (
            <View style={styles.headerActions}>
              <HeaderIconButton
                icon="create-outline"
                label="Editar treino"
                onPress={() => router.push({ pathname: '/checkin/edit/[id]', params: { id: item.id } })}
              />
              <HeaderIconButton icon="trash-outline" label="Apagar treino" onPress={confirmDelete} color={theme.danger} />
            </View>
          ) : undefined
        }
      />
      <FlatList
        data={comments}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <CheckinCard item={item} userId={userId} onToggleReaction={onToggleReaction} expanded />
            <ThemedText type="heading">
              Comentários {comments.length > 0 ? `(${comments.length})` : ''}
            </ThemedText>
          </View>
        }
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary">
            Ninguém comentou ainda. Manda aquele incentivo (ou zoeira).
          </ThemedText>
        }
        renderItem={({ item: comment }) => (
          <Pressable onLongPress={() => confirmDeleteComment(comment)} style={styles.comment}>
            <Avatar name={comment.author?.display_name ?? '?'} path={comment.author?.avatar_path} size={34} />
            <View style={styles.flex}>
              <ThemedText type="small">
                <ThemedText type="smallBold">{comment.author?.display_name ?? 'Alguém'} </ThemedText>
                {comment.content}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {timeAgo(comment.created_at)}
              </ThemedText>
            </View>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
      />
      <View
        style={[
          styles.inputBar,
          { borderColor: theme.border, paddingBottom: insets.bottom + Spacing.two, backgroundColor: theme.background },
        ]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Comenta aí..."
          placeholderTextColor={theme.textSecondary}
          multiline
          maxLength={500}
          style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar comentário"
          onPress={send}
          disabled={!text.trim() || sending}
          style={[styles.send, { backgroundColor: theme.tint, opacity: !text.trim() || sending ? 0.4 : 1 }]}>
          <Ionicons name="arrow-up" size={22} color={theme.onTint} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
  },
  loading: {
    marginTop: Spacing.six,
  },
  list: {
    padding: Spacing.three,
    paddingBottom: Spacing.five,
  },
  header: {
    gap: Spacing.four,
    marginBottom: Spacing.three,
  },
  comment: {
    flexDirection: 'row',
    gap: Spacing.two + Spacing.one,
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
