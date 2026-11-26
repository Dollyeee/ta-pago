import { Platform } from 'react-native';
import type { ExerciseSessionRecord } from 'react-native-health-connect';

import { toISODate } from '@/lib/dates';

/**
 * Health Connect (Android): lê os treinos que o relógio, Google Fit, Samsung Health etc.
 * gravaram no celular. O pacote é carregado só quando usado, porque no Expo Go
 * (sem o módulo nativo) importar ele direto derruba o app.
 */
async function loadHealthConnect() {
  return import('react-native-health-connect');
}

// Tipos de exercício do Health Connect (androidx ExerciseSessionRecord) -> atividades do app
const TYPE_TO_ACTIVITY: Record<number, string> = {
  56: 'run', // RUNNING
  57: 'run', // RUNNING_TREADMILL
  79: 'walk', // WALKING
  37: 'walk', // HIKING
  8: 'bike', // BIKING
  9: 'bike', // BIKING_STATIONARY
  73: 'swim', // SWIMMING_OPEN_WATER
  74: 'swim', // SWIMMING_POOL
  70: 'gym', // STRENGTH_TRAINING
  81: 'gym', // WEIGHTLIFTING
  83: 'yoga', // YOGA
  48: 'yoga', // PILATES
  44: 'fight', // MARTIAL_ARTS
  11: 'fight', // BOXING
  64: 'sport', // SOCCER
  5: 'sport', // BASKETBALL
  76: 'sport', // TENNIS
  75: 'sport', // TABLE_TENNIS
  78: 'sport', // VOLLEYBALL
  36: 'functional', // HIGH_INTENSITY_INTERVAL_TRAINING
  13: 'functional', // CALISTHENICS
};

export type ImportedWorkout = {
  id: string;
  activity: string;
  title: string;
  minutes: number;
  /** YYYY-MM-DD local */
  date: string;
  startTime: string;
};

export type HealthStatus = 'available' | 'needs-update' | 'unavailable';

export async function healthConnectStatus(): Promise<HealthStatus> {
  if (Platform.OS !== 'android') return 'unavailable';
  try {
    const hc = await loadHealthConnect();
    const status = await hc.getSdkStatus();
    if (status === hc.SdkAvailabilityStatus.SDK_AVAILABLE) return 'available';
    if (status === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'needs-update';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Pede permissão de leitura e devolve os treinos desde `sinceDate` (YYYY-MM-DD), mais novos primeiro */
export async function readWorkoutsSince(sinceDate: string): Promise<ImportedWorkout[] | 'denied'> {
  const hc = await loadHealthConnect();
  await hc.initialize();
  const granted = await hc.requestPermission([{ accessType: 'read', recordType: 'ExerciseSession' }]);
  if (!granted.some((p) => p.recordType === 'ExerciseSession')) return 'denied';

  const [y, m, d] = sinceDate.split('-').map(Number);
  const { records } = await hc.readRecords('ExerciseSession', {
    timeRangeFilter: {
      operator: 'between',
      startTime: new Date(y, m - 1, d).toISOString(),
      endTime: new Date().toISOString(),
    },
  });

  return (records as ExerciseSessionRecord[])
    .map((r) => ({
      id: r.metadata?.id ?? r.startTime,
      activity: TYPE_TO_ACTIVITY[r.exerciseType] ?? 'other',
      title: r.title?.trim() ?? '',
      minutes: Math.max(1, Math.round((Date.parse(r.endTime) - Date.parse(r.startTime)) / 60_000)),
      date: toISODate(new Date(r.startTime)),
      startTime: r.startTime,
    }))
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
}

export async function openHealthConnect() {
  try {
    const hc = await loadHealthConnect();
    hc.openHealthConnectSettings();
  } catch {
    // sem Health Connect
  }
}
