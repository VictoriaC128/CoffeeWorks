// Recipe names are unique (case-insensitive, ignoring extra spaces).

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** True when another recipe (not `exceptId`) already has this name. */
export function isNameTaken(name: string, all: { id: string; title: string }[], exceptId?: string): boolean {
  const n = norm(name);
  return all.some((r) => r.id !== exceptId && norm(r.title) === n);
}

/**
 * The name itself when free, otherwise the next free running number:
 * "Orea V4 Apex" → "Orea V4 Apex 2" → "Orea V4 Apex 3". A trailing number on
 * the base is continued rather than doubled ("Orea 2" → "Orea 3").
 */
export function nextFreeName(name: string, all: { id: string; title: string }[], exceptId?: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!isNameTaken(clean, all, exceptId)) return clean;
  const m = clean.match(/^(.*?)\s+(\d+)$/);
  const base = m ? m[1] : clean;
  let n = m ? parseInt(m[2], 10) + 1 : 2;
  while (isNameTaken(`${base} ${n}`, all, exceptId)) n++;
  return `${base} ${n}`;
}

/** Extra line for a delete warning: "Used by 3 recipes. They will use No bean." */
export function usedNote(count: number, fallback: string): string {
  if (!count) return '';
  return `\n\nUsed by ${count} recipe${count === 1 ? '' : 's'}. ${count === 1 ? 'It' : 'They'} will use ${fallback} instead.`;
}

/** Older versions appended "[Machine: …][Grinder: …]" to notes; tools now live in Gear. */
export function stripToolTags(notes: string): string {
  return notes.replace(/\s*\[(Machine|Grinder|Portafilter|Shower Screen|Dripper|Paper): [^\]]*\]/g, '').trim();
}
