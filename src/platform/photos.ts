// Photos for brews and bean bags. On the phone they are saved as files in the
// app's private storage (not in the backup text, which would be too large).
// In a desktop browser (development) a small data URL is kept instead.
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { isNative } from './native';

export type PhotoSource = 'camera' | 'gallery';

/** Take or pick a photo and store it. Returns the stored path/URI, or null if cancelled. */
export async function addPhoto(source: PhotoSource, prefix: string): Promise<string | null> {
  if (!isNative) return pickInBrowser();
  try {
    const photo = await Camera.getPhoto({
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      resultType: CameraResultType.Uri,
      quality: 75,
      width: 1600,
      correctOrientation: true,
      saveToGallery: false,
    });
    if (!photo.path && !photo.webPath) return null;
    // Copy into app storage so it survives the camera cache being cleared
    const name = `photos/${prefix}-${Date.now()}.${photo.format || 'jpeg'}`;
    const read = await Filesystem.readFile({ path: photo.path ?? photo.webPath! });
    const saved = await Filesystem.writeFile({ path: name, data: read.data as string, directory: Directory.Data, recursive: true });
    return saved.uri;
  } catch (e) {
    // The user closed the camera, or permission was refused
    console.warn('Photo not taken', e);
    return null;
  }
}

/** Something an <img src> can show. */
export function photoSrc(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('data:') || path.startsWith('http')) return path;
  return Capacitor.convertFileSrc(path);
}

/** Native file path for tools that read the file (e.g. label reading). */
export function photoFilePath(path: string): string {
  return path;
}

export async function deletePhoto(path?: string) {
  if (!path || !isNative || path.startsWith('data:')) return;
  try { await Filesystem.deleteFile({ path }); } catch { /* already gone */ }
}

function pickInBrowser(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      // Shrink to keep browser storage small
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(file);
    };
    input.click();
  });
}
