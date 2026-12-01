import { Share, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { rankLabel } from '@/components/challenge-card';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useGradients, useTheme } from '@/hooks/use-theme';
import { scoringInfo } from '@/lib/activities';
import { formatRange } from '@/lib/dates';
import type { Challenge, LeaderboardRow as Row } from '@/lib/types';

const SITE = 'https://dollyeee.github.io/ta-pago/';

type Props = {
  challenge: Challenge;
  /** ranking final, do 1º pro último */
  board: Row[];
  rematchId: string | null;
  onRematch: () => void;
  onOpenRematch: (id: string) => void;
};

const firstName = (name: string) => name.split(' ')[0];

/** Quem ganhou e quem perdeu (empates entram juntos); sem pontos, ninguém */
export function finalResult(board: Row[]) {
  const top = board[0]?.points ?? 0;
  if (top === 0) return null;
  const low = Math.min(...board.map((r) => r.points));
  return {
    champions: board.filter((r) => r.points === top),
    losers: low < top ? board.filter((r) => r.points === low) : [],
    top,
  };
}

const joinNames = (rows: Row[]) => rows.map((r) => firstName(r.display_name)).join(' e ');

/** Texto do resultado pra mandar no grupo */
export function resultMessage(challenge: Challenge, board: Row[]) {
  const unit = scoringInfo(challenge.scoring).unit;
  const result = finalResult(board);
  const lines = [
    `🏆 Resultado do ${challenge.name} (${formatRange(challenge.start_date, challenge.end_date)})`,
    '',
    ...board.map((r) => `${r.points > 0 ? rankLabel(r.rank) : '–'} ${r.display_name}: ${r.points} ${unit}`),
  ];
  if (challenge.stake && result?.losers.length) {
    lines.push('', `🎲 ${challenge.stake}`, `Quem paga: ${joinNames(result.losers)} 😅`);
  }
  lines.push('', `Bora pra revanche? Tá Pago: ${SITE}`);
  return lines.join('\n');
}

/** Cartão do desafio encerrado: campeão, quem paga a aposta, compartilhar e revanche */
export function ChallengeResult({ challenge, board, rematchId, onRematch, onOpenRematch }: Props) {
  const theme = useTheme();
  const { soft } = useGradients();
  const result = finalResult(board);
  const unit = scoringInfo(challenge.scoring).unit;

  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement, backgroundImage: soft, borderColor: theme.tint }]}>
      <ThemedText type="caption" themeColor="tint" style={styles.kicker}>
        Resultado final
      </ThemedText>

      {result ? (
        <View style={styles.champion}>
          <View style={styles.avatars}>
            {result.champions.slice(0, 3).map((r, i) => (
              <View key={r.user_id} style={i > 0 && styles.overlap}>
                <Avatar name={r.display_name} path={r.avatar_path} size={56} ring={theme.tint} />
              </View>
            ))}
          </View>
          <View style={styles.flex}>
            <ThemedText type="subtitle">
              {result.champions.length > 1
                ? `Empate: ${joinNames(result.champions)}`
                : `${firstName(result.champions[0].display_name)} levou! 🏆`}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {result.top} {unit} · {board.length} na disputa
            </ThemedText>
          </View>
        </View>
      ) : (
        <ThemedText type="subtitle">Ninguém pontuou dessa vez 😶</ThemedText>
      )}

      {!!challenge.stake && !!result?.losers.length && (
        <View style={[styles.stake, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <ThemedText style={styles.stakeEmoji}>🎲</ThemedText>
          <View style={styles.flex}>
            <ThemedText type="caption" themeColor="textSecondary">
              {challenge.stake}
            </ThemedText>
            <ThemedText type="smallBold">Quem paga: {joinNames(result.losers)} 😅</ThemedText>
          </View>
        </View>
      )}

      <View style={styles.actions}>
        <Button
          title="Compartilhar"
          icon="share-social"
          variant="secondary"
          size="sm"
          style={styles.flex}
          onPress={() => Share.share({ message: resultMessage(challenge, board) }).catch(() => {})}
        />
        {rematchId ? (
          <Button title="Ver revanche" icon="arrow-forward" size="sm" style={styles.flex} onPress={() => onOpenRematch(rematchId)} />
        ) : (
          <Button title="Revanche 🔁" size="sm" style={styles.flex} onPress={onRematch} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg + 2,
    borderWidth: 1.5,
    padding: Spacing.three + 2,
    gap: Spacing.three,
  },
  kicker: {
    textTransform: 'uppercase',
    letterSpacing: 1.4,
    fontWeight: 800,
  },
  champion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatars: {
    flexDirection: 'row',
  },
  overlap: {
    marginLeft: -16,
  },
  flex: {
    flex: 1,
  },
  stake: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  stakeEmoji: {
    fontSize: 26,
    lineHeight: 32,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
