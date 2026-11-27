import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';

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
  const context = ImageManipulator.manipulate(photo.uri);
  if (!photo.width || photo.width > MAX_WIDTH) {
    context.resize({ width: MAX_WIDTH, height: null });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });

  // no navegador a foto é um endereço blob:/data:, que o expo-file-system não lê
  const data =
    Platform.OS === 'web' ? await (await fetch(saved.uri)).arrayBuffer() : await new File(saved.uri).arrayBuffer();
  const path = `${userId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

  const { error } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(path, data, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}
