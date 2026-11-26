import type { Dispatch, SetStateAction } from 'react';
import { Alert } from 'react-native';

import { withToggledReaction } from '@/components/checkin-card';
import { friendlyError, toggleReaction } from '@/lib/api';
import type { FeedItem } from '@/lib/types';

/** Reage na hora (otimista) e desfaz recarregando se o servidor recusar */
export function useReactionToggle(
  userId: string,
  setItems: Dispatch<SetStateAction<FeedItem[]>>,
  reload: () => void
) {
  return async (item: FeedItem, emoji: string) => {
    const active = item.reactions.some((r) => r.emoji === emoji && r.user_id === userId);
    setItems((items) => withToggledReaction(items, item.id, userId, emoji));
    try {
      await toggleReaction(item.id, userId, emoji, active);
    } catch (error) {
      Alert.alert('Não deu pra reagir', friendlyError(error));
      reload();
    }
  };
}
