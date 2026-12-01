import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ChallengeChat } from '@/components/challenge-chat';
import { CheckinCard } from '@/components/checkin-card';
import { SegmentedControl } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { ChallengeResult } from '@/components/challenge-result';
import { LeaderboardRow } from '@/components/leaderboard';
import { Podium } from '@/components/podium';
import { ProgressBar } from '@/components/progress-bar';
import { HeaderIconButton, ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { TodayBar } from '@/components/today-bar';
import { Radius, Spacing } from '@/constants/theme';
import { useReactionToggle } from '@/hooks/use-reaction-toggle';
import { useRealtime } from '@/hooks/use-realtime';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { scoringInfo } from '@/lib/activities';
import {
  deleteChallenge,
  fetchChallenge,
  fetchFeed,
  fetchLeaderboard,
  fetchMessages,
  fetchTrainedToday,
  fetchRestingOn,
  fetchRematchId,
  createRematch,
  friendlyError,
  leaveChallenge,
  nudge,
  removeMember,
} from '@/lib/api';
import { addDays, challengeStatus, formatRange, statusLabel, toISODate } from '@/lib/dates';
import { inviteMessage } from '@/lib/invite';
import type { Challenge, FeedItem, LeaderboardRow as Row, Message } from '@/lib/types';
import { useUserId } from '@/providers/session';

type Tab = 'ranking' | 'feed' | 'chat';

export default function ChallengeScreen() {
  // tab=chat quando vem de uma notificação de mensagem
  const { id, tab: initialTab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const userId = useUserId();
  const router = useRouter();
  const theme = useTheme();
  const { soft } = useGradients();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<Tab>(initialTab === 'chat' || initialTab === 'feed' ? initialTab : 'ranking');
  const [challenge, setChallenge] = useState<Challenge | null | undefined>(undefined);
  const [board, setBoard] = useState<Row[]>([]);
  const [trainedToday, setTrainedToday] = useState<Set<string>>(new Set());
  const [restingToday, setRestingToday] = useState<Set<string>>(new Set());
  const [rematchId, setRematchId] = useState<string | null>(null);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [feedCursor, setFeedCursor] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadChallenge = useCallback(async () => {
    try {
      const c = await fetchChallenge(id);
      setChallenge(c);
      if (c) {
        const [rows, trained] = await Promise.all([
          fetchLeaderboard(c.id, c.scoring),
          fetchTrainedToday(c.id, toISODate()),
        ]);
        setBoard(rows);
        setTrainedToday(trained);
        fetchRestingOn(
          rows.map((r) => r.user_id),
          toISODate()
        )
          .then(setRestingToday)
          .catch(() => {});
        if (challengeStatus(c.start_date, c.end_date).state === 'ended') {
          fetchRematchId(c.id)
            .then(setRematchId)
            .catch(() => {});
        }
      }
    } catch {
      setChallenge((current) => current ?? null);
    }
  }, [id]);

  const loadFeed = useCallback(async () => {
    try {
      const page = await fetchFeed({ challengeId: id });
      setFeed(page.items);
      setFeedCursor(page.cursor);
    } catch {
      // mantém o que já estava na tela
    }
  }, [id]);

  const loadMessages = useCallback(async () => {
    try {
      setMessages(await fetchMessages(id));
    } catch {
      // idem
    }
  }, [id]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadChallenge(), loadFeed(), loadMessages()]);
  }, [loadChallenge, loadFeed, loadMessages]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const filter = `challenge_id=eq.${id}`;
  useRealtime(
    `challenge-${id}`,
    [
      { table: 'checkins', filter },
      { table: 'challenge_members', filter },
      { table: 'comments', filter },
      { table: 'reactions', filter },
      { table: 'rest_days' },
    ],
    () => {
      loadChallenge();
      loadFeed();
    }
  );
  useRealtime(`chat-${id}`, [{ table: 'messages', filter }], loadMessages);

  const onToggleReaction = useReactionToggle(userId, setFeed, loadFeed);

  const loadMoreFeed = async () => {
    if (!feedCursor) return;
    try {
      const page = await fetchFeed({ challengeId: id, before: feedCursor });
      setFeed((current) => [...current, ...page.items.filter((i) => !current.some((c) => c.id === i.id))]);
      setFeedCursor(page.cursor);
    } catch {
      // tenta de novo no próximo scroll
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  if (challenge === undefined) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader />
        <ActivityIndicator style={styles.loading} color={theme.tint} />
      </View>
    );
  }

  if (challenge === null) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ScreenHeader />
        <EmptyState emoji="🤷" title="Esse desafio sumiu" message="Foi apagado ou você saiu dele." />
      </View>
    );
  }

  const isOwner = challenge.created_by === userId;
  const today = toISODate();
  const status = challengeStatus(challenge.start_date, challenge.end_date, today);
  // dá pra fazer check-in durante o desafio e até 1 dia depois (treino de ontem)
  const canCheckIn = today >= challenge.start_date && addDays(today, -1) <= challenge.end_date;

  const share = () => Share.share({ message: inviteMessage(challenge) });

  function openMenu() {
    if (!challenge) return;
    const name = challenge.name;
    const edit = { text: 'Editar desafio', onPress: () => router.push({ pathname: '/challenge/edit/[id]', params: { id: challenge.id } }) };
    Alert.alert(name, undefined, [
      { text: 'Convidar amigos', onPress: share },
      ...(isOwner ? [edit] : []),
      isOwner
        ? {
            text: 'Apagar desafio',
            style: 'destructive',
            onPress: () =>
              Alert.alert('Apagar o desafio?', 'Vai tudo junto: treinos, comentários e chat. Não tem volta.', [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Excluir',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await deleteChallenge(challenge.id);
                      router.back();
                    } catch (e) {
                      Alert.alert('Erro', friendlyError(e));
                    }
                  },
                },
              ]),
          }
        : {
            text: 'Arregar (sair do desafio)',
            style: 'destructive',
            onPress: () =>
              Alert.alert('Vai arregar? 🐔', 'Você sai do ranking. Se mudar de ideia, volta com o código.', [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Arregar',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await leaveChallenge(challenge.id, userId);
                      router.back();
                    } catch (e) {
                      Alert.alert('Erro', friendlyError(e));
                    }
                  },
                },
              ]),
          },
      { text: 'Fechar', style: 'cancel' },
    ]);
  }

  const openProfile = (row: Row) => router.push({ pathname: '/user/[id]', params: { id: row.user_id } });

  function confirmNudge(row: Row) {
    if (!challenge) return;
    const challengeId = challenge.id;
    Alert.alert(`Cobrar ${row.display_name}? 👉`, 'Chega notificação pra pessoa e fica registrado no chat. Ninguém escapa.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cobrar 👉',
        onPress: async () => {
          try {
            await nudge(challengeId, row.user_id);
            loadMessages();
          } catch (e) {
            Alert.alert('Ih, não deu', friendlyError(e));
          }
        },
      },
    ]);
  }

  function confirmRematch() {
    if (!challenge) return;
    Alert.alert(
      'Revanche? 🔁',
      'Cria um desafio novo com as mesmas regras e a mesma galera, começando hoje. Todo mundo já entra (quem não quiser é só arregar).',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Bora',
          onPress: async () => {
            try {
              const newId = await createRematch(challenge.id);
              router.replace({ pathname: '/challenge/[id]', params: { id: newId } });
            } catch (e) {
              Alert.alert('Não deu pra criar a revanche', friendlyError(e));
            }
          },
        },
      ]
    );
  }

  function confirmRemove(row: Row) {
    if (!challenge || !isOwner || row.user_id === userId) return;
    const challengeId = challenge.id;
    Alert.alert(`Tirar ${row.display_name} do desafio?`, 'Sai do ranking. Se tiver o código, consegue voltar.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Tirar',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeMember(challengeId, row.user_id);
            loadChallenge();
          } catch (e) {
            Alert.alert('Erro', friendlyError(e));
          }
        },
      },
    ]);
  }

  const rules = [
    challenge.min_minutes > 0 && `⏱ Treino com menos de ${challenge.min_minutes} min não conta`,
    challenge.one_per_day && challenge.scoring === 'checkins' && '📅 Só 1 treino por dia conta',
  ].filter(Boolean) as string[];

  // pódio só quando os três primeiros já pontuaram; o resto segue na lista
  const podium = board.filter((r) => r.points > 0).length >= 3 ? board.slice(0, 3) : null;
  const listRows = podium ? board.slice(3) : board;

  const hero = (
    <View style={styles.hero}>
      {status.state === 'ended' && (
        <ChallengeResult
          challenge={challenge}
          board={board}
          rematchId={rematchId}
          onRematch={confirmRematch}
          onOpenRematch={(rid) => router.push({ pathname: '/challenge/[id]', params: { id: rid } })}
        />
      )}
      {!!challenge.description && <ThemedText type="small">{challenge.description}</ThemedText>}
      <View style={[styles.heroCard, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
        <View style={styles.heroRow}>
          <View style={styles.flex}>
            <ThemedText type="smallBold">{statusLabel(status)}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {formatRange(challenge.start_date, challenge.end_date)} · pontua por{' '}
              {scoringInfo(challenge.scoring).label.toLowerCase()}
            </ThemedText>
          </View>
          <Pressable
            onPress={share}
            style={[styles.code, { backgroundColor: theme.background, borderColor: theme.border }]}>
            <ThemedText type="caption" themeColor="textSecondary">
              Convite
            </ThemedText>
            <View style={styles.codeRow}>
              <ThemedText type="smallBold" style={styles.mono}>
                {challenge.invite_code}
              </ThemedText>
              <Ionicons name="share-outline" size={14} color={theme.tint} />
            </View>
          </Pressable>
        </View>
        {status.state === 'active' && <ProgressBar value={status.progress} />}
        {rules.map((rule) => (
          <ThemedText key={rule} type="caption" themeColor="textSecondary">
            {rule}
          </ThemedText>
        ))}
      </View>
      {!!challenge.stake && (
        <View style={[styles.stake, { backgroundColor: theme.tintSoft, backgroundImage: soft, borderColor: theme.tint }]}>
          <ThemedText style={styles.stakeEmoji}>🎲</ThemedText>
          <View style={styles.flex}>
            <ThemedText type="caption" themeColor="tint">
              Aposta
            </ThemedText>
            <ThemedText type="smallBold">{challenge.stake}</ThemedText>
          </View>
        </View>
      )}
      {status.state === 'active' && board.length > 0 && (
        <TodayBar
          members={board}
          trained={trainedToday}
          resting={restingToday}
          userId={userId}
          onOpen={openProfile}
          onNudge={confirmNudge}
        />
      )}
      {podium && (
        <Podium
          top={podium}
          scoring={challenge.scoring}
          userId={userId}
          onOpen={openProfile}
          onLongPress={isOwner ? (row) => row.user_id !== userId && confirmRemove(row) : undefined}
        />
      )}
      {isOwner && board.length > 1 && (
        <ThemedText type="caption" themeColor="textSecondary">
          Segura o dedo em alguém do ranking pra tirar do desafio.
        </ThemedText>
      )}
    </View>
  );

  const fab = canCheckIn && tab !== 'chat' && (
    <Button
      title="Pagar"
      icon="checkmark"
      onPress={() => router.push({ pathname: '/checkin/new', params: { challengeId: challenge.id } })}
      style={[styles.fab, { bottom: insets.bottom + Spacing.three }]}
    />
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.flex, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title={challenge.name}
        subtitle={`${board.length} ${board.length === 1 ? 'participante' : 'participantes'}`}
        right={<HeaderIconButton icon="ellipsis-horizontal" label="Opções" onPress={openMenu} />}
      />
      <View style={styles.tabs}>
        <SegmentedControl
          options={[
            { id: 'ranking', label: '🏆 Ranking' },
            { id: 'feed', label: '📸 Treinos' },
            { id: 'chat', label: '💬 Chat' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'ranking' && (
        <FlatList
          data={listRows}
          keyExtractor={(r) => r.user_id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={hero}
          renderItem={({ item }) => (
            <LeaderboardRow
              row={item}
              scoring={challenge.scoring}
              isMe={item.user_id === userId}
              onPress={() => openProfile(item)}
              onLongPress={isOwner && item.user_id !== userId ? () => confirmRemove(item) : undefined}
            />
          )}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.two }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.tint} />}
        />
      )}

      {tab === 'feed' && (
        <FlatList
          data={feed}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <CheckinCard item={item} userId={userId} onToggleReaction={onToggleReaction} />
          )}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
          onEndReached={loadMoreFeed}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.tint} />}
          ListEmptyComponent={
            <EmptyState emoji="📸" title="Ninguém pagou ainda" message="Seja o primeiro a pagar o treino 🔥" />
          }
        />
      )}

      {tab === 'chat' && (
        <ChallengeChat challengeId={challenge.id} userId={userId} messages={messages} onSent={loadMessages} />
      )}

      {fab}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  loading: {
    marginTop: Spacing.six,
  },
  tabs: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  list: {
    padding: Spacing.three,
    paddingBottom: 120,
  },
  hero: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  heroCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  code: {
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  mono: {
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  stake: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
  },
  stakeEmoji: {
    fontSize: 26,
    lineHeight: 32,
  },
  fab: {
    position: 'absolute',
    right: Spacing.three,
    borderRadius: 28,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
});
