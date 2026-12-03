import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';

import { reportError } from '@/lib/error-reporting';
import { PHOTOS_BUCKET, supabase } from '@/lib/supabase';

const MAX_WIDTH = 1080;

export type PickedPhoto = { uri: string; width: number };

/** Abre a câmera ou a galeria. Retorna null se a pessoa cancelar. */
export async function pickPhoto(
  source: 'camera' | 'library',
  aspect: [number, number] = [4, 5]
): Promise<PickedPhoto | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 1,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Sem acesso à câmera', 'Libera a câmera nas configurações do celular pra tirar a foto.');
      return null;
    }
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }

  if (result.canceled) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, width: asset.width };
}

/** Reduz a foto pra no máximo 1080px de largura, comprime em JPEG e envia pro Storage. Retorna o caminho. */
export async function uploadPhoto(photo: PickedPhoto, userId: string, prefix = 'checkin'): Promise<string> {
  try {
    const data = Platform.OS === 'web' ? await shrinkOnWeb(photo.uri) : await shrinkOnDevice(photo);
    const path = `${userId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

    const { error } = await supabase.storage
      .from(PHOTOS_BUCKET)
      .upload(path, data, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    return path;
  } catch (e) {
    // a tela mostra o aviso e segura o erro, então manda pro monitor daqui
    reportError(e, { kind: 'foto' });
    throw e;
  }
}

async function shrinkOnDevice(photo: PickedPhoto): Promise<ArrayBuffer> {
  const context = ImageManipulator.manipulate(photo.uri);
  if (!photo.width || photo.width > MAX_WIDTH) {
    context.resize({ width: MAX_WIDTH, height: null });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return new File(saved.uri).arrayBuffer();
}

/**
 * No navegador desenha a foto direto no tamanho final e gera o JPEG.
 * O ImageManipulator na web copia a foto inteira num canvas do tamanho original, e o Safari do
 * iPhone não aguenta canvas grande (foto de 24/48 MP): dá "The index is not in the allowed range".
 */
async function shrinkOnWeb(uri: string): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não deu pra ler essa foto. Tenta outra.'));
    el.src = uri;
  });
  const scale = Math.min(1, MAX_WIDTH / (img.naturalWidth || MAX_WIDTH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Não deu pra preparar a foto. Tenta de novo.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.7));
    if (!blob) throw new Error('Não deu pra preparar a foto. Tenta de novo.');
    return blob;
  } finally {
    // o Safari segura a memória do canvas até zerar o tamanho
    canvas.width = 0;
    canvas.height = 0;
  }
}
