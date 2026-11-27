import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

const MAX_WIDTH = 1600;

export interface PreparedImage {
  uri: string;
  base64: string;
  width: number;
  height: number;
}

export type ImageSource = 'camera' | 'library';

export class PermissionDeniedError extends Error {}

// Returns null when the user cancels.
export async function pickImage(source: ImageSource): Promise<string | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new PermissionDeniedError('Camera permission is needed to take a photo.');
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

export async function compressImage(uri: string): Promise<PreparedImage> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const image =
    original.width > MAX_WIDTH
      ? await ImageManipulator.manipulate(uri).resize({ width: MAX_WIDTH }).renderAsync()
      : original;
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new Error('Could not read the compressed image.');
  return { uri: saved.uri, base64: saved.base64, width: saved.width, height: saved.height };
}

// React Native can't upload a Blob from a file URI reliably; an ArrayBuffer body works everywhere.
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export async function uploadJpeg(bucket: string, path: string, base64: string): Promise<string> {
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, base64ToArrayBuffer(base64), { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  return path;
}
