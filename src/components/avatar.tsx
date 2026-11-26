import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { photoUrl } from '@/lib/supabase';

const COLORS = ['#FF5A1F', '#7C5CFF', '#12A594', '#E5484D', '#0090FF', '#D6409F', '#F5A524', '#3E9B4F'];

function colorFor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

type Props = { name: string; path?: string | null; size?: number };

export function Avatar({ name, path, size = 40 }: Props) {
  const uri = photoUrl(path);
  const dimensions = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={dimensions} contentFit="cover" transition={150} />;
  }

  return (
    <View style={[styles.fallback, dimensions, { backgroundColor: colorFor(name) }]}>
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials(name || '?')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: 800,
  },
});
