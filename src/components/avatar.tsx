import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { photoUrl } from '@/lib/supabase';

// Cor de cada pessoa sem foto (é a "cara" dela no app, por isso não muda com o tema)
const GRADIENTS: [string, string][] = [
  ['#FF7A45', '#FF3D71'],
  ['#7C5CFF', '#B84DE0'],
  ['#12A594', '#2EC5FF'],
  ['#E5484D', '#FF8A3D'],
  ['#0090FF', '#5B7CFF'],
  ['#D6409F', '#FF6FB5'],
  ['#F5A524', '#FF6A33'],
  ['#2F9E5B', '#8BD17C'],
  ['#8E4DFF', '#FF4D9D'],
  ['#00A3A3', '#4DD6A0'],
];

/** FNV-1a: espalha melhor nomes parecidos entre as cores */
function gradientFor(name: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return GRADIENTS[(hash >>> 0) % GRADIENTS.length];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

type Props = {
  name: string;
  path?: string | null;
  size?: number;
  /** anel colorido em volta (ex.: quem já pagou o treino, o primeiro do ranking) */
  ring?: string;
};

export function Avatar({ name, path, size = 40, ring }: Props) {
  const uri = photoUrl(path);
  const dimensions = { width: size, height: size, borderRadius: size / 2 };
  const [from, to] = gradientFor(name || '?');

  const face = uri ? (
    <Image source={{ uri }} style={dimensions} contentFit="cover" transition={150} />
  ) : (
    <View
      style={[
        styles.fallback,
        dimensions,
        { backgroundColor: from, backgroundImage: `linear-gradient(135deg, ${from}, ${to})` },
      ]}>
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials(name || '?')}</Text>
    </View>
  );

  if (!ring) return face;
  const gap = Math.max(2, Math.round(size / 20));
  return (
    <View style={[styles.ring, { borderColor: ring, borderRadius: size / 2 + gap * 2, padding: gap }]}>{face}</View>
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
  ring: {
    borderWidth: 2,
  },
});
