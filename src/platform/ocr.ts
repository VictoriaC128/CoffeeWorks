// Reads the text on a bag label with ML Kit text recognition. It runs on the
// phone itself (no network, no account) and only in the native app; in a
// desktop browser it returns null and the UI explains that.
import { TextRecognition } from '@capacitor-mlkit/text-recognition';
import type { Point, Rect, TextLine } from '@capacitor-mlkit/text-recognition';
import { isNative } from './native';
import { photoFilePath } from './photos';

export interface OcrLine {
  text: string;
  /** Height of the line in image pixels (0 when unknown). Bigger = larger type. */
  height: number;
}

export interface OcrResult {
  text: string;
  lines: OcrLine[];
}

/** True where label reading can run (the Android/iOS app). */
export const canReadLabel = isNative;

function heightOf(box?: Rect, corners?: Point[]): number {
  // Corner points follow rotated text better than the axis-aligned box
  if (corners && corners.length === 4) {
    const [tl, tr, br, bl] = corners;
    const left = Math.hypot(bl.x - tl.x, bl.y - tl.y);
    const right = Math.hypot(br.x - tr.x, br.y - tr.y);
    const h = (left + right) / 2;
    if (h > 0) return h;
  }
  if (box) return Math.max(0, box.bottom - box.top);
  return 0;
}

function lineHeight(line: TextLine): number {
  return Math.round(heightOf(line.boundingBox, line.cornerPoints));
}

/** Run text recognition on a stored photo. Null on the web, or if it fails. */
export async function readLabel(path: string): Promise<OcrResult | null> {
  if (!isNative || !path || path.startsWith('data:')) return null;
  let file = photoFilePath(path);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(file)) file = `file://${file}`;
  try {
    const res = await TextRecognition.processImage({ path: file });
    const lines: OcrLine[] = [];
    for (const block of res.blocks ?? []) {
      for (const line of block.lines ?? []) {
        const text = line.text.trim();
        if (text) lines.push({ text, height: lineHeight(line) });
      }
    }
    if (!lines.length && res.text) {
      for (const t of res.text.split(/\r?\n/)) if (t.trim()) lines.push({ text: t.trim(), height: 0 });
    }
    return { text: res.text ?? lines.map((l) => l.text).join('\n'), lines };
  } catch (e) {
    console.warn('Label reading failed', e);
    return null;
  }
}
