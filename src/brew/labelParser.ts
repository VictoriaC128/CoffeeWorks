// Turns the text read off a coffee bag (see src/platform/ocr.ts) into bean
// fields. Pure functions only: no React, no Capacitor, no storage, so it can be
// run and tested anywhere. Everything here is a best guess; the user reviews
// every suggestion before it touches the form.
//
// Examples (lines as `text (height)`):
//
//   MANHATTAN COFFEE ROASTERS (40)
//   CHELCHELE (120)
//   ETHIOPIA · GEDEB (38)
//   Washed · Heirloom 74112 (30)
//   1,950 - 2,100 masl (28)
//   Tasting notes: Jasmine, white peach, bergamot (30)
//   Roasted on 12/03/2026 (26)
//   -> { roaster: 'Manhattan Coffee Roasters', name: 'Chelchele', origin: 'Ethiopia',
//        region: 'Gedeb', process: 'washed', varietal: 'Heirloom / 74112',
//        elevationMeters: 2025, tastingNotes: ['Jasmine', 'White Peach', 'Bergamot'],
//        roastDate: '2026-03-12' }
//
//   Onyx Coffee Lab (30) / Colombia Pink Bourbon (90) / Anaerobic Natural (30)
//   Strawberry / Cacao Nib / Rum (28) / Omni roast (22) / Roast date 3 Feb 2026 (20)
//   -> { roaster: 'Onyx Coffee Lab', name: 'Colombia Pink Bourbon', origin: 'Colombia',
//        varietal: 'Pink Bourbon', process: 'anaerobic_fermentation', roastLevel: 'med_light',
//        tastingNotes: ['Strawberry', 'Cacao Nib', 'Rum'], roastDate: '2026-02-03' }
//
//   Region: Huila / Variety: Caturra, Castillo / Process: Honey / Altitude 1750m
//   Best before 01.09.2027 / Roasted 14.03.26 / Medium-light roast
//   -> { origin: 'Colombia', region: 'Huila', varietal: 'Caturra, Castillo', process: 'honey',
//        elevationMeters: 1750, roastDate: '2026-03-14', roastLevel: 'med_light' }
import type { ProcessMethod, RoastLevel } from '../types/coffee';

export interface LabelOcr {
  text: string;
  lines: { text: string; height: number }[];
}

export interface LabelFields {
  name?: string;
  roaster?: string;
  origin?: string;
  region?: string;
  varietal?: string;
  process?: ProcessMethod;
  roastLevel?: RoastLevel;
  /** YYYY-MM-DD */
  roastDate?: string;
  tastingNotes?: string[];
  elevationMeters?: number;
}

// ---------------------------------------------------------------- text helpers

/** Lower case, no accents, curly quotes straightened. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .toLowerCase();
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-word (or whole-phrase) match on already-folded text. */
function hasTerm(folded: string, term: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${escapeRe(term)}($|[^a-z0-9])`).test(folded);
}

function stripTerm(folded: string, term: string): string {
  return folded.replace(new RegExp(`(^|[^a-z0-9])${escapeRe(term)}(?=$|[^a-z0-9])`, 'g'), '$1 ');
}

const GRADES = new Set(['aa', 'ab', 'pb', 'tt', 'shb', 'shg', 'ep', 'fw', 'dr', 'sl', 'gr1', 'g1', 'g2']);

/** ALL CAPS or all lower case text becomes Title Case; mixed case is kept. */
export function smartCase(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim();
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (!letters) return t;
  const allUpper = letters === letters.toUpperCase();
  const allLower = letters === letters.toLowerCase();
  if (!allUpper && !allLower) return t;
  const small = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'of', 'and', 'the', 'da', 'do', 'dos', 'di']);
  return t
    .toLowerCase()
    .split(' ')
    .map((w, i) => {
      if (/\d/.test(w)) return w.toUpperCase(); // SL28, 74112
      if (allUpper && GRADES.has(w)) return w.toUpperCase(); // Kiambu AA
      if (i > 0 && small.has(w)) return w;
      return w.replace(/(^|[-'(/])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
    })
    .join(' ');
}

const cleanValue = (s: string) =>
  s
    .replace(/^[\s:\-–—|·•.,]+/, '')
    .replace(/[\s:\-–—|·•.,®™]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

// ------------------------------------------------------------------ dictionaries

/** Coffee-growing countries: [display name, folded spellings]. */
const COUNTRIES: [string, string[]][] = [
  ['Ethiopia', ['ethiopia', 'ethiopian', 'etiopia']],
  ['Kenya', ['kenya', 'kenyan']],
  ['Rwanda', ['rwanda', 'rwandan']],
  ['Burundi', ['burundi', 'burundian']],
  ['Uganda', ['uganda', 'ugandan']],
  ['Tanzania', ['tanzania', 'tanzanian']],
  ['DR Congo', ['dr congo', 'drc', 'democratic republic of congo', 'democratic republic of the congo', 'congo']],
  ['Malawi', ['malawi']],
  ['Zambia', ['zambia']],
  ['Zimbabwe', ['zimbabwe']],
  ['Cameroon', ['cameroon']],
  ['Madagascar', ['madagascar']],
  ['Ivory Coast', ['ivory coast', "cote d'ivoire"]],
  ['St Helena', ['st helena', 'saint helena']],
  ['Yemen', ['yemen', 'yemeni']],
  ['Colombia', ['colombia', 'colombian']],
  ['Brazil', ['brazil', 'brasil', 'brazilian']],
  ['Peru', ['peru', 'peruvian']],
  ['Ecuador', ['ecuador', 'ecuadorian']],
  ['Bolivia', ['bolivia', 'bolivian']],
  ['Venezuela', ['venezuela']],
  ['Guatemala', ['guatemala', 'guatemalan']],
  ['Honduras', ['honduras', 'honduran']],
  ['El Salvador', ['el salvador', 'salvadoran', 'salvadorian']],
  ['Costa Rica', ['costa rica', 'costa rican']],
  ['Nicaragua', ['nicaragua', 'nicaraguan']],
  ['Panama', ['panama', 'panamanian']],
  ['Mexico', ['mexico', 'mexican']],
  ['Jamaica', ['jamaica', 'jamaican']],
  ['Haiti', ['haiti', 'haitian']],
  ['Dominican Republic', ['dominican republic']],
  ['Cuba', ['cuba', 'cuban']],
  ['Puerto Rico', ['puerto rico']],
  ['Hawaii', ['hawaii', 'hawaiian']],
  ['Indonesia', ['indonesia', 'indonesian']],
  ['Papua New Guinea', ['papua new guinea', 'png']],
  ['India', ['india', 'indian']],
  ['Vietnam', ['vietnam', 'viet nam', 'vietnamese']],
  ['Thailand', ['thailand', 'thai']],
  ['Laos', ['laos', 'lao']],
  ['Myanmar', ['myanmar', 'burma']],
  ['China', ['china', 'chinese']],
  ['Philippines', ['philippines', 'filipino']],
  ['Timor-Leste', ['timor-leste', 'timor leste', 'east timor', 'timor']],
  ['Taiwan', ['taiwan']],
  ['Nepal', ['nepal']],
  ['Australia', ['australia']],
];

/** Well-known growing regions: [display name, country or null if shared]. */
const REGIONS: [string, string | null][] = [
  // Ethiopia
  ['Yirgacheffe', 'Ethiopia'], ['Yirgachefe', 'Ethiopia'], ['Sidama', 'Ethiopia'], ['Sidamo', 'Ethiopia'], ['Guji', 'Ethiopia'],
  ['Gedeb', 'Ethiopia'], ['Gedeo', 'Ethiopia'], ['Harrar', 'Ethiopia'], ['Harar', 'Ethiopia'], ['Limu', 'Ethiopia'], ['Jimma', 'Ethiopia'],
  ['Kaffa', 'Ethiopia'], ['Bench Maji', 'Ethiopia'], ['West Arsi', 'Ethiopia'], ['Arsi', 'Ethiopia'], ['Nensebo', 'Ethiopia'],
  ['Uraga', 'Ethiopia'], ['Hambela', 'Ethiopia'], ['Shakiso', 'Ethiopia'], ['Kochere', 'Ethiopia'], ['Bensa', 'Ethiopia'],
  ['Bona Zuria', 'Ethiopia'], ['Agaro', 'Ethiopia'], ['Gera', 'Ethiopia'], ['Banko Gotiti', 'Ethiopia'], ['Worka', 'Ethiopia'],
  // Kenya
  ['Nyeri', 'Kenya'], ['Kirinyaga', 'Kenya'], ['Kiambu', 'Kenya'], ["Murang'a", 'Kenya'], ['Muranga', 'Kenya'], ['Embu', 'Kenya'],
  ['Meru', 'Kenya'], ['Machakos', 'Kenya'], ['Mount Kenya', 'Kenya'], ['Mt Kenya', 'Kenya'], ['Kisii', 'Kenya'], ['Othaya', 'Kenya'],
  // Rwanda, Burundi, Uganda, Tanzania, DR Congo
  ['Nyamasheke', 'Rwanda'], ['Huye', 'Rwanda'], ['Gakenke', 'Rwanda'], ['Rutsiro', 'Rwanda'], ['Nyaruguru', 'Rwanda'], ['Rulindo', 'Rwanda'],
  ['Kayanza', 'Burundi'], ['Ngozi', 'Burundi'], ['Muyinga', 'Burundi'], ['Kirundo', 'Burundi'],
  ['Mt Elgon', 'Uganda'], ['Mount Elgon', 'Uganda'], ['Bugisu', 'Uganda'], ['Rwenzori', 'Uganda'],
  ['Kilimanjaro', 'Tanzania'], ['Mbeya', 'Tanzania'], ['Arusha', 'Tanzania'], ['Mbozi', 'Tanzania'],
  ['Kivu', null], ['South Kivu', 'DR Congo'], ['North Kivu', 'DR Congo'],
  // Yemen
  ['Haraz', 'Yemen'], ['Bani Matar', 'Yemen'], ["Sana'a", 'Yemen'], ['Haymah', 'Yemen'], ['Raymah', 'Yemen'],
  // Colombia
  ['Huila', 'Colombia'], ['Nariño', 'Colombia'], ['Cauca', 'Colombia'], ['Tolima', 'Colombia'], ['Antioquia', 'Colombia'],
  ['Quindío', 'Colombia'], ['Risaralda', 'Colombia'], ['Caldas', 'Colombia'], ['Santander', 'Colombia'], ['Valle del Cauca', 'Colombia'],
  ['Sierra Nevada', 'Colombia'], ['Pitalito', 'Colombia'], ['Acevedo', 'Colombia'], ['Planadas', 'Colombia'], ['Inzá', 'Colombia'],
  ['Buesaco', 'Colombia'], ['Popayán', 'Colombia'], ['Cundinamarca', 'Colombia'], ['Boyacá', 'Colombia'],
  // Brazil
  ['Minas Gerais', 'Brazil'], ['Sul de Minas', 'Brazil'], ['Cerrado', 'Brazil'], ['Cerrado Mineiro', 'Brazil'], ['Mogiana', 'Brazil'],
  ['Chapada Diamantina', 'Brazil'], ['Espírito Santo', 'Brazil'], ['Bahia', 'Brazil'], ['Mantiqueira', 'Brazil'], ['Carmo de Minas', 'Brazil'],
  // Peru, Ecuador, Bolivia
  ['Cajamarca', 'Peru'], ['Amazonas', 'Peru'], ['Junín', 'Peru'], ['Cusco', 'Peru'], ['Puno', 'Peru'], ['San Martín', 'Peru'], ['Jaén', 'Peru'],
  ['Loja', 'Ecuador'], ['Pichincha', 'Ecuador'], ['Zamora Chinchipe', 'Ecuador'], ['Imbabura', 'Ecuador'], ['Galápagos', 'Ecuador'],
  ['Caranavi', 'Bolivia'], ['Yungas', 'Bolivia'], ['Samaipata', 'Bolivia'],
  // Central America and Mexico
  ['Huehuetenango', 'Guatemala'], ['Antigua', 'Guatemala'], ['Atitlán', 'Guatemala'], ['Acatenango', 'Guatemala'], ['Fraijanes', 'Guatemala'],
  ['Cobán', 'Guatemala'], ['Nuevo Oriente', 'Guatemala'],
  ['Santa Bárbara', 'Honduras'], ['Marcala', 'Honduras'], ['Copán', 'Honduras'], ['Ocotepeque', 'Honduras'], ['Comayagua', 'Honduras'],
  ['Intibucá', 'Honduras'], ['El Paraíso', 'Honduras'],
  ['Santa Ana', 'El Salvador'], ['Apaneca', 'El Salvador'], ['Chalatenango', 'El Salvador'], ['Ahuachapán', 'El Salvador'],
  ['Tarrazú', 'Costa Rica'], ['West Valley', 'Costa Rica'], ['Central Valley', 'Costa Rica'], ['Naranjo', 'Costa Rica'], ['Tres Ríos', 'Costa Rica'],
  ['Brunca', 'Costa Rica'], ['Orosi', 'Costa Rica'], ['Chirripó', 'Costa Rica'],
  ['Jinotega', 'Nicaragua'], ['Matagalpa', 'Nicaragua'], ['Nueva Segovia', 'Nicaragua'], ['Estelí', 'Nicaragua'], ['Madriz', 'Nicaragua'],
  ['Boquete', 'Panama'], ['Volcán', 'Panama'], ['Chiriquí', 'Panama'], ['Renacimiento', 'Panama'],
  ['Chiapas', 'Mexico'], ['Oaxaca', 'Mexico'], ['Veracruz', 'Mexico'], ['Puebla', 'Mexico'],
  ['Blue Mountain', 'Jamaica'], ['Kona', 'Hawaii'], ["Ka'u", 'Hawaii'],
  // Asia and Pacific
  ['Sumatra', 'Indonesia'], ['Java', 'Indonesia'], ['Sulawesi', 'Indonesia'], ['Toraja', 'Indonesia'], ['Flores', 'Indonesia'],
  ['Bali', 'Indonesia'], ['Kintamani', 'Indonesia'], ['Aceh', 'Indonesia'], ['Gayo', 'Indonesia'], ['Lintong', 'Indonesia'],
  ['Mandheling', 'Indonesia'], ['Kerinci', 'Indonesia'],
  ['Eastern Highlands', 'Papua New Guinea'], ['Western Highlands', 'Papua New Guinea'], ['Simbu', 'Papua New Guinea'],
  ['Chikmagalur', 'India'], ['Karnataka', 'India'], ['Coorg', 'India'], ['Kerala', 'India'], ['Araku', 'India'],
  ['Yunnan', 'China'], ["Pu'er", 'China'], ['Baoshan', 'China'],
  ['Chiang Mai', 'Thailand'], ['Chiang Rai', 'Thailand'], ['Doi Chang', 'Thailand'], ['Doi Saket', 'Thailand'],
  ['Da Lat', 'Vietnam'], ['Lam Dong', 'Vietnam'], ['Son La', 'Vietnam'],
  ['Bolaven', 'Laos'], ['Shan State', 'Myanmar'], ['Benguet', 'Philippines'], ['Alishan', 'Taiwan'],
];

/** Coffee varieties: folded spelling -> display. Longer names are tried first. */
const VARIETIES: Record<string, string> = {
  'pink bourbon': 'Pink Bourbon', 'red bourbon': 'Red Bourbon', 'yellow bourbon': 'Yellow Bourbon', 'bourbon pointu': 'Bourbon Pointu',
  bourbon: 'Bourbon', typica: 'Typica', 'typica mejorado': 'Typica Mejorado', caturra: 'Caturra', 'red catuai': 'Red Catuai',
  'yellow catuai': 'Yellow Catuai', catuai: 'Catuai', pacamara: 'Pacamara', pacas: 'Pacas', sl28: 'SL28', 'sl-28': 'SL28',
  sl34: 'SL34', 'sl-34': 'SL34', 'ruiru 11': 'Ruiru 11', batian: 'Batian', heirloom: 'Heirloom', landrace: 'Landrace',
  '74110': '74110', '74112': '74112', '74158': '74158', '74165': '74165', castillo: 'Castillo', catimor: 'Catimor',
  sarchimor: 'Sarchimor', 'mundo novo': 'Mundo Novo', maragogype: 'Maragogype', maragogipe: 'Maragogipe', 'villa sarchi': 'Villa Sarchi',
  gesha: 'Gesha', geisha: 'Geisha', sidra: 'Sidra', 'wush wush': 'Wush Wush', laurina: 'Laurina', mokka: 'Mokka', tabi: 'Tabi',
  chiroso: 'Chiroso', marsellesa: 'Marsellesa', parainema: 'Parainema', obata: 'Obata', icatu: 'Icatu', ombligon: 'Ombligon',
  papayo: 'Papayo', eugenioides: 'Eugenioides', liberica: 'Liberica', robusta: 'Robusta', arara: 'Arara', jember: 'Jember',
  abyssinia: 'Abyssinia', 'rume sudan': 'Rume Sudan', s795: 'S795', kurume: 'Kurume', dega: 'Dega', wolisho: 'Wolisho',
  kudhumi: 'Kudhumi', centroamericano: 'Centroamericano', starmaya: 'Starmaya', lempira: 'Lempira', bernardina: 'Bernardina',
};
const VARIETY_KEYS = Object.keys(VARIETIES).sort((a, b) => b.length - a.length);

/** Words that tell a line is a list of flavours when no "notes" label is printed. */
const FLAVOUR_WORDS = [
  'jasmine', 'bergamot', 'peach', 'apricot', 'nectarine', 'plum', 'cherry', 'cherries', 'strawberry', 'raspberry', 'blueberry',
  'blackberry', 'blackcurrant', 'currant', 'grape', 'lemon', 'lime', 'orange', 'mandarin', 'tangerine', 'grapefruit', 'citrus',
  'yuzu', 'lychee', 'mango', 'papaya', 'pineapple', 'passionfruit', 'passion fruit', 'guava', 'banana', 'apple', 'pear', 'melon',
  'fig', 'raisin', 'prune', 'cranberry', 'pomegranate', 'kiwi', 'tropical', 'berry', 'berries', 'stone fruit', 'rose', 'hibiscus',
  'lavender', 'floral', 'blossom', 'elderflower', 'chamomile', 'tea', 'earl grey', 'honey', 'caramel', 'toffee', 'butterscotch',
  'molasses', 'sugar', 'maple', 'syrup', 'chocolate', 'cocoa', 'cacao', 'nougat', 'praline', 'hazelnut', 'almond', 'walnut', 'pecan',
  'peanut', 'nutty', 'marzipan', 'vanilla', 'cinnamon', 'clove', 'cardamom', 'nutmeg', 'ginger', 'spice', 'spiced', 'tobacco',
  'cedar', 'malt', 'biscuit', 'toast', 'butter', 'cream', 'yogurt', 'yoghurt', 'wine', 'winey', 'rum', 'whisky', 'whiskey', 'brandy',
  'liqueur', 'candy', 'bubblegum', 'cola', 'lemonade', 'marmalade', 'jam', 'juicy', 'brown sugar', 'cane sugar', 'panela',
];

// ------------------------------------------------------------------- line model

export interface Line {
  i: number;
  raw: string;
  f: string; // folded
  h: number;
}

const LABEL_WORDS =
  'origin|country(?: of origin)?|grown in|region|area|district|province|department|variet(?:y|ies|als?)|cultivars?|process(?:ing)?(?: method)?|proceso|method|altitude|elevation|alt\\.?|grown at|producer|farm|farmer|finca|washing station|station|estate|lot|cooperative|co-op|roast(?:ed)?(?: on| date| level| degree| profile)?|roasting date|tasting notes?|notes?|best before|exp(?:iry)?|net(?: wt| weight)?|weight';
const ANY_LABEL = new RegExp(`^(?:${LABEL_WORDS})\\s*[:\\-–—|]`, 'i');

function toLines(ocr: LabelOcr): Line[] {
  const src = ocr.lines?.length ? ocr.lines : (ocr.text || '').split(/\r?\n/).map((text) => ({ text, height: 0 }));
  return src
    .map((l) => ({ raw: l.text.replace(/\s+/g, ' ').trim(), h: Number.isFinite(l.height) ? l.height : 0 }))
    .filter((l) => l.raw.length > 0)
    .map((l, i) => ({ i, raw: l.raw, f: fold(l.raw), h: l.h }));
}

/** "Label: value" or "Label value" or a bare "Label" with the value on the next line. */
function findLabelled(lines: Line[], label: string, needColon = false): { line: Line; value: string; valueLine: Line } | null {
  const re = new RegExp(`^(?:${label})\\b\\s*(${needColon ? '[:\\-–—|]' : '[:\\-–—|]?'})\\s*(.*)$`, 'i');
  for (const line of lines) {
    const m = line.raw.match(re);
    if (!m) continue;
    let value = cleanValue(m[2]);
    let valueLine = line;
    if (!value) {
      const next = lines[line.i + 1];
      if (next && !ANY_LABEL.test(next.raw)) {
        value = cleanValue(next.raw);
        valueLine = next;
      }
    }
    if (value) return { line, value, valueLine };
  }
  return null;
}

// --------------------------------------------------------------------- origin

/** Countries named in a line, in the order they are written. */
function countriesIn(f: string): string[] {
  const out: [string, number][] = [];
  for (const [name, spellings] of COUNTRIES) {
    for (const s of spellings) {
      const m = f.match(new RegExp(`(^|[^a-z0-9])${escapeRe(s)}($|[^a-z0-9])`));
      if (m) {
        out.push([name, m.index ?? 0]);
        break;
      }
    }
  }
  return out.sort((a, b) => a[1] - b[1]).map(([n]) => n);
}

function regionsIn(f: string): [string, string | null][] {
  return REGIONS.filter(([name]) => hasTerm(f, fold(name)));
}

export function findOrigin(lines: Line[]): { origin?: string; region?: string; lines: Set<number> } {
  const used = new Set<number>();
  const counts = new Map<string, { n: number; first: number }>();
  const labelled = findLabelled(lines, 'origin|country(?: of origin)?|grown in|product of');
  for (const line of lines) {
    for (const [k, c] of countriesIn(line.f).entries()) {
      const e = counts.get(c) ?? { n: 0, first: line.i * 100 + k };
      e.n += labelled?.valueLine.i === line.i ? 3 : 1;
      counts.set(c, e);
    }
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1].n - a[1].n || a[1].first - b[1].first);
  let origin: string | undefined;
  const isBlend = lines.some((l) => hasTerm(l.f, 'blend'));
  if (ranked.length > 1 && isBlend) origin = ranked.slice(0, 3).map(([c]) => c).join(' / ');
  else if (ranked.length) origin = ranked[0][0];
  if (origin && labelled && countriesIn(fold(labelled.value)).length) used.add(labelled.line.i).add(labelled.valueLine.i);

  // Region: a labelled "Region:" wins, else the first known region that fits the country
  let region: string | undefined;
  const regLabel = findLabelled(lines, 'region|area|district|province|department|zone');
  if (regLabel) {
    // "Yirgacheffe, Ethiopia" -> "Yirgacheffe"
    const parts = regLabel.value
      .split(/\s*[,/·|]\s*|\s+-\s+/)
      .map(cleanValue)
      .filter((p) => p && !COUNTRIES.some(([, sp]) => sp.includes(fold(p))));
    if (parts.length) {
      region = smartCase(parts.join(', '));
      used.add(regLabel.line.i).add(regLabel.valueLine.i);
    }
  }
  const regionHit = (f: string) => regionsIn(f).find(([, c]) => !origin || c === null || origin.includes(c));
  if (region) {
    const hit = regionHit(fold(region));
    if (!origin && hit?.[1]) origin = hit[1];
  } else {
    for (const line of lines) {
      const hit = regionHit(line.f);
      if (hit) {
        region = hit[0];
        if (!origin && hit[1]) origin = hit[1];
        break;
      }
    }
  }
  if (!origin && labelled) {
    // A country not in the list, printed after "Origin:" (but not "Origin Coffee Roasters")
    const v = labelled.value;
    if (/^[\p{L}\s'-]{3,30}$/u.test(v) && v.split(/\s+/).length <= 3 && !ROASTER_RE.test(fold(v))) {
      origin = smartCase(v);
      used.add(labelled.line.i).add(labelled.valueLine.i);
    }
  }
  return { origin, region, lines: used };
}

// -------------------------------------------------------------------- process

const PROCESS_RULES: { value: ProcessMethod; strong: RegExp; weak?: RegExp }[] = [
  { value: 'thermal_shock', strong: /thermal[\s-]*shock/ },
  { value: 'carbonic_maceration', strong: /carbonic/ },
  { value: 'co_fermented', strong: /co[\s-]?ferment|fruit[\s-]+ferment|\binfused\b/ },
  { value: 'anaerobic_fermentation', strong: /anaerob|anoxic/ },
  {
    value: 'honey',
    strong: /\b(yellow|red|black|white|golden|purple)[\s-]+honey\b|\bhoney[\s-]+process|pulped[\s-]+natural|\bmiel\b/,
    weak: /\bhoney\b/,
  },
  { value: 'natural', strong: /\bnatural[\s-]+process|\bdry[\s-]+process|\bsun[\s-]+dried\b/, weak: /\bnaturals?\b/ },
  { value: 'washed', strong: /\b(fully[\s-]+|double[\s-]+)?washed\b|\bwet[\s-]+process|\blavado\b/ },
];

function processIn(f: string, allowWeak: boolean): ProcessMethod | undefined {
  for (const r of PROCESS_RULES) if (r.strong.test(f) || (allowWeak && r.weak?.test(f))) return r.value;
  return undefined;
}

export function findProcess(lines: Line[], skip: Set<number>): { value?: ProcessMethod; lines: Set<number> } {
  const used = new Set<number>();
  const labelled = findLabelled(lines, 'process(?:ing)?(?: method)?|proceso|method');
  if (labelled) {
    const v = processIn(fold(labelled.value), true);
    if (v) return { value: v, lines: used.add(labelled.line.i).add(labelled.valueLine.i) };
  }
  // Strong words anywhere; bare "honey"/"natural" only on short lines that are not a flavour list
  for (const r of PROCESS_RULES) {
    for (const line of lines) {
      if (skip.has(line.i)) continue;
      const short = line.f.split(/\s+/).length <= 4 && !/[,&/+]/.test(line.f) && !ROASTER_RE.test(line.f);
      const inContext = /\bprocess/.test(line.f) || short;
      if (r.strong.test(line.f) || (inContext && r.weak?.test(line.f))) return { value: r.value, lines: used };
    }
  }
  return { lines: used };
}

// ----------------------------------------------------------------- roast level

const ROAST_RULES: [RoastLevel, RegExp][] = [
  ['nanyang_wok', /nanyang|\bwok\b|butter[\s-]+roast|kopi[\s-]+roast/],
  ['med_light', /\b(light|lt)[\s-]*(to[\s-]*)?(medium|med)\b|\b(medium|med)[\s-]*(to[\s-]*)?light\b|\bomni/],
  ['med_dark', /\b(medium|med)[\s-]*(to[\s-]*)?dark\b|\bdark[\s-]*(to[\s-]*)?(medium|med)\b|full[\s-]+city/],
  ['light', /\blight\b|\bnordic\b|filter[\s-]+roast|roasted[\s-]+for[\s-]+filter|\bcinnamon[\s-]+roast/],
  ['dark', /\bdark\b|french[\s-]+roast|italian[\s-]+roast|\bvienna\b/],
  ['medium', /\bmedium\b|\bmed\b|espresso[\s-]+roast|roasted[\s-]+for[\s-]+espresso|\bcity[\s-]+roast/],
];

export function findRoastLevel(lines: Line[], skip: Set<number>): RoastLevel | undefined {
  for (const line of lines) {
    if (skip.has(line.i)) continue;
    const f = line.f;
    // "Omni" and "espresso/filter roast" stand on their own
    const always = /\bomni|espresso[\s-]+roast|filter[\s-]+roast|roasted[\s-]+for[\s-]+(espresso|filter)|nanyang|butter[\s-]+roast/.test(f);
    const roastCtx = /\broast(ed|ing)?\b/.test(f) && !/roaster|roastery|roasted\s+by/.test(f);
    let text = always || roastCtx ? f : '';
    // "Roast level" on its own line, value on the next
    if (roastCtx && /^roast(ing)?\s*(level|degree|profile)?\s*[:\-–]?\s*$/.test(f) && lines[line.i + 1]) text += ' ' + lines[line.i + 1].f;
    if (!text) continue;
    for (const [level, re] of ROAST_RULES) if (re.test(text)) return level;
  }
  return undefined;
}

// ----------------------------------------------------------------------- dates

const MONTH_RE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

const pad = (n: number) => String(n).padStart(2, '0');

function makeDate(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > days) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Pick the first reading (in order of preference: day-first, this year) that is not in the future. */
function pickReading(options: (string | null)[], todayIso: string): string | null {
  const valid = options.filter((o): o is string => !!o);
  if (!valid.length) return null;
  const soon = addDays(todayIso, 2);
  return valid.find((o) => o <= soon) ?? valid[0];
}

/** All dates written in one line, as YYYY-MM-DD. */
export function datesIn(text: string, todayIso: string, allowNoYear = false): string[] {
  let f = fold(text);
  const out: string[] = [];
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => string | null) => {
    f = f.replace(re, (...args) => {
      const m = args.slice(0, -2) as unknown as RegExpMatchArray;
      const d = fn(m);
      if (d) out.push(d);
      return d ? ' '.repeat(String(args[0]).length) : String(args[0]);
    });
  };
  // 2026-03-12, 2026/03/12, 2026.03.12
  take(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g, (m) => makeDate(+m[1], +m[2], +m[3]));
  // 12/03/2026, 12.03.26, 03-12-2026
  take(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g, (m) => {
    const a = +m[1], b = +m[2], y = +m[3];
    if (a > 12) return makeDate(y, b, a);
    if (b > 12) return makeDate(y, a, b);
    return pickReading([makeDate(y, b, a), makeDate(y, a, b)], todayIso);
  });
  // 12 Mar 2026, 12th March 2026, 12-Mar-26, 12MAR26
  take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-/.]*(?:of\\s+)?${MONTH_RE}[\\s\\-/.,']*(\\d{4}|\\d{2})\\b`, 'g'), (m) =>
    makeDate(+m[3], MONTHS[m[2]], +m[1]),
  );
  // Mar 12, 2026 / March 12th 2026
  take(new RegExp(`\\b${MONTH_RE}[\\s\\-/.]*(\\d{1,2})(?:st|nd|rd|th)?,?[\\s\\-/.']+(\\d{4}|\\d{2})\\b`, 'g'), (m) =>
    makeDate(+m[3], MONTHS[m[1]], +m[2]),
  );
  if (allowNoYear && !out.length) {
    // Hand-written stickers: "Roasted 12 Mar" or "Roasted 12/03" (this year, or last year if that is still ahead)
    const year = +todayIso.slice(0, 4);
    const withYear = (mk: (y: number) => string | null) => pickReading([mk(year), mk(year - 1)], todayIso);
    take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-/.]*(?:of\\s+)?${MONTH_RE}(?![a-z])`, 'g'), (m) =>
      withYear((y) => makeDate(y, MONTHS[m[2]], +m[1])),
    );
    take(new RegExp(`\\b${MONTH_RE}[\\s\\-/.]*(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'g'), (m) => withYear((y) => makeDate(y, MONTHS[m[1]], +m[2])));
    take(/\b(\d{1,2})[/.](\d{1,2})\b/g, (m) => {
      const a = +m[1], b = +m[2];
      if (a > 12) return withYear((y) => makeDate(y, b, a));
      if (b > 12) return withYear((y) => makeDate(y, a, b));
      return withYear((y) => pickReading([makeDate(y, b, a), makeDate(y, a, b)], todayIso));
    });
  }
  return out;
}

const ROAST_DATE_CTX = /\broast(ed|ing)?\b|\bfreshly\b|\bpacked\b|\bpack(ing)? date|\bprod(uction)?\b|\bmfg\b/;
const NOT_ROAST_CTX = /best[\s-]*(before|by)|\bbb[:\s]|\bbbe\b|\bexp(iry|ires|\.)?\b|use[\s-]+by|consume[\s-]+by|\bbest\b/;

export function findRoastDate(lines: Line[], today: Date): { value?: string; lines: Set<number> } {
  const todayIso = isoDay(today);
  const found: { d: string; line: number; roast: boolean; bad: boolean }[] = [];
  lines.forEach((line, idx) => {
    const prev = lines[idx - 1];
    // "Roast date" printed above the date
    const prevLabel = prev && ROAST_DATE_CTX.test(prev.f) && datesIn(prev.raw, todayIso).length === 0;
    const prevBad = prev && NOT_ROAST_CTX.test(prev.f) && datesIn(prev.raw, todayIso).length === 0;
    const roast = ROAST_DATE_CTX.test(line.f) || !!prevLabel;
    const bad = NOT_ROAST_CTX.test(line.f) || (!!prevBad && !ROAST_DATE_CTX.test(line.f));
    for (const d of datesIn(line.raw, todayIso, roast)) found.push({ d, line: line.i, roast, bad });
  });
  const pick =
    found.find((c) => c.roast && !c.bad) ??
    found
      .filter((c) => !c.bad && c.d <= addDays(todayIso, 2))
      .sort((a, b) => (a.d < b.d ? 1 : -1))[0];
  return pick ? { value: pick.d, lines: new Set(found.map((c) => c.line)) } : { lines: new Set(found.map((c) => c.line)) };
}

// --------------------------------------------------------------- tasting notes

const NOTES_START =
  /^(?:our\s+|cup\s+)?(?:tasting\s+notes?|taste\s+notes?|tastes?\s+like|tasting|taste|we\s+taste|notes?|cup(?:ping)?(?:\s+notes?|\s+profile)?|in\s+the\s+cup|flavou?r(?:s|\s+notes?|\s+profile)?|profile)\b\s*(?:of\s+)?[:\-–—|]?\s*(.*)$/i;
const NOTES_ANY = /(?:tasting\s+notes?|tastes?\s+like|notes\s+of|in\s+the\s+cup|flavou?r\s+notes?)\s*[:\-–—]?\s*(.*)$/i;
const SPLIT = /\s*(?:,|\/|&|\+|;|•|·|\||\band\b|\bwith\b|\s-\s)\s*/i;

function cleanNote(s: string): string | null {
  let t = s
    .replace(/^(hints?|notes?|touch|a\s+touch|flavou?rs?|tones?)\s+of\s+/i, '')
    .replace(/^(and|with|of|some|a)\s+/i, '')
    .replace(/\s+(finish|aftertaste|notes?)$/i, '');
  t = cleanValue(t);
  if (t.length < 3 || t.length > 32 || /\d/.test(t) || !/[a-z]/i.test(t) || t.split(/\s+/).length > 4) return null;
  if (/cup of excellence|\bcoe\b|roast|origin|process/i.test(t)) return null;
  const c = smartCase(t);
  return /^[a-z]/.test(c) ? c[0].toUpperCase() + c.slice(1) : c;
}

const looksLikeNoteLine = (raw: string) =>
  !/\d/.test(raw) && !ANY_LABEL.test(raw) && raw.length <= 70 && raw.split(SPLIT).every((p) => p.split(/\s+/).length <= 4);

function flavourScore(raw: string): { parts: string[]; hits: number } {
  const parts = raw.split(SPLIT).map((p) => p.trim()).filter(Boolean);
  const hits = parts.filter((p) => FLAVOUR_WORDS.some((w) => hasTerm(fold(p), w))).length;
  return { parts, hits };
}

export function findTastingNotes(lines: Line[]): { value?: string[]; lines: Set<number> } {
  const used = new Set<number>();
  const chunks: string[] = [];
  for (const line of lines) {
    if (/cup of excellence|\bcoe\b/.test(line.f)) continue;
    const m = line.raw.match(NOTES_START) ?? line.raw.match(NOTES_ANY);
    if (!m) continue;
    used.add(line.i);
    let rest = cleanValue(m[1] ?? '');
    if (rest) chunks.push(rest);
    // Continue onto following lines while they read like more notes
    let j = line.i + 1;
    while (j < lines.length && j <= line.i + 3) {
      const next = lines[j];
      // The line straight after a bare "Tasting notes" label always counts
      const continues =
        (j === line.i + 1 && !rest) || /[,&/+]\s*$/.test(lines[j - 1].raw) || flavourScore(next.raw).hits > 0;
      if (!continues || !looksLikeNoteLine(next.raw)) break;
      chunks.push(next.raw);
      used.add(next.i);
      rest = next.raw;
      j++;
    }
    if (chunks.length) break;
  }
  if (!chunks.length) {
    // No label: a line (or two) that is mostly flavour words separated by commas, slashes or &
    for (const line of lines) {
      if (!looksLikeNoteLine(line.raw)) continue;
      const { parts, hits } = flavourScore(line.raw);
      if (parts.length >= 2 && hits >= Math.max(2, Math.ceil(parts.length / 2))) {
        chunks.push(line.raw);
        used.add(line.i);
        const next = lines[line.i + 1];
        if (next && looksLikeNoteLine(next.raw) && flavourScore(next.raw).hits >= 1) {
          chunks.push(next.raw);
          used.add(next.i);
        }
        break;
      }
    }
  }
  const notes: string[] = [];
  for (const part of chunks.join(', ').split(SPLIT)) {
    const n = cleanNote(part);
    if (n && !notes.some((x) => x.toLowerCase() === n.toLowerCase())) notes.push(n);
  }
  return notes.length ? { value: notes.slice(0, 8), lines: used } : { lines: used };
}

// ------------------------------------------------------------------- elevation

const NUM = '(\\d{1,2}[,.\\s]\\d{3}|\\d{3,4})';
const ELEV_UNIT = new RegExp(
  `${NUM}(?:\\s*(?:-|–|—|to|~)\\s*${NUM})?\\s*(m\\.?\\s?a\\.?\\s?s\\.?\\s?l\\.?|masl|mts?|meters?|metres?|m|ft|feet)(?![a-z])`,
  'i',
);
const ELEV_LABEL = new RegExp(`(?:altitude|elevation|\\balt\\b\\.?|grown at|height)\\s*[:\\-–]?\\s*${NUM}(?:\\s*(?:-|–|—|to|~)\\s*${NUM})?`, 'i');

const toNum = (s?: string) => (s ? parseInt(s.replace(/[,.\s]/g, ''), 10) : NaN);

export function findElevation(lines: Line[]): { value?: number; lines: Set<number> } {
  for (const line of lines) {
    const f = line.f;
    let lo = NaN, hi = NaN, feet = false;
    const u = f.match(ELEV_UNIT);
    if (u) {
      lo = toNum(u[1]);
      hi = toNum(u[2]);
      feet = /^f/.test(u[3]);
    } else {
      const l = f.match(ELEV_LABEL);
      if (l) {
        lo = toNum(l[1]);
        hi = toNum(l[2]);
        feet = /\bf(ee)?t\b/.test(f);
      }
    }
    if (!Number.isFinite(lo)) continue;
    // A range becomes its middle
    let m = Number.isFinite(hi) && hi > lo ? (lo + hi) / 2 : lo;
    if (feet) m *= 0.3048;
    m = Math.round(m);
    if (m >= 200 && m <= 3500) return { value: m, lines: new Set([line.i]) };
  }
  return { lines: new Set() };
}

// --------------------------------------------------------------------- varietal

export function findVarietal(lines: Line[], skip: Set<number>): { value?: string; lines: Set<number> } {
  const labelled = findLabelled(lines, 'variet(?:y|ies|als?)|cultivars?');
  if (labelled) {
    return { value: smartCase(labelled.value), lines: new Set([labelled.line.i, labelled.valueLine.i]) };
  }
  const found: string[] = [];
  for (const line of lines) {
    if (skip.has(line.i)) continue;
    let f = line.f;
    for (const k of VARIETY_KEYS) {
      if (hasTerm(f, k)) {
        const v = VARIETIES[k];
        if (!found.includes(v)) found.push(v);
        f = stripTerm(f, k);
      }
    }
  }
  return found.length ? { value: found.join(' / '), lines: new Set() } : { lines: new Set() };
}

// ---------------------------------------------------------------------- roaster

const ROASTER_RE =
  /\b(coffee|coffees|roasters?|roastery|roasting|roastworks|roast\s*works|kaffe|kaffee|kafe|cafe|caffe|torrefazione|torrefaction|tostadores?|tostaduria|rosterij|rosterei|brewing\s+co|coffee\s+co|coffee\s+lab)\b/;
const NOT_ROASTER =
  /specialt?y|speciality|single[\s-]+origin|arabica|whole[\s-]+beans?|\bground\b|filter[\s-]+coffee|\bdecaf|\bnet\b|weight|\bwt\b|tasting|notes|roasted[\s-]+(on|in|for|at)|freshly|100\s*%|\bblend\b|product|www|\.com|@|\d{3,}/;

export function findRoaster(lines: Line[], skip: Set<number>): { value?: string; line?: number } {
  // "Roasted by X"
  for (const line of lines) {
    const m = line.raw.match(/roasted\s+by\s*[:\-]?\s*(.+)$/i);
    if (m && cleanValue(m[1]).length >= 3) return { value: smartCase(cleanValue(m[1])), line: line.i };
  }
  const maxH = Math.max(0, ...lines.map((l) => l.h));
  const candidates = lines.filter((l) => !skip.has(l.i) && ROASTER_RE.test(l.f) && !NOT_ROASTER.test(l.f) && l.raw.length <= 48);
  if (!candidates.length) return {};
  // Prefer near the top, then larger type
  const score = (l: Line) => l.i / Math.max(1, lines.length) - (maxH ? (l.h / maxH) * 0.3 : 0);
  const best = candidates.sort((a, b) => score(a) - score(b))[0];
  return { value: smartCase(cleanValue(best.raw)), line: best.i };
}

// ------------------------------------------------------------------------- name

const GENERIC_LINE =
  /^(single[\s-]+origin|specialt?y coffee|speciality coffee|whole[\s-]+beans?|ground|filter|espresso|omni|decaf(feinated)?|coffee|blend|limited|microlot|micro[\s-]+lot|new|seasonal|arabica|100% arabica|product of .*)$/;
const NOT_NAME = /\b\d+\s*(g|gr|kg|oz|lbs?|ml)\b|www|\.com|@|best before|net\b|\bwt\b|roasted|\broast\b|\bomni\b|masl|altitude|elevation|variet|cultivar|process|producer|region|origin|notes|tasting/;

/** Text left on a line once known field words (country, region, process...) are taken out. */
function leftover(f: string): string {
  let t = f;
  for (const [, spellings] of COUNTRIES) for (const s of spellings) t = stripTerm(t, s);
  for (const [name] of REGIONS) t = stripTerm(t, fold(name));
  for (const k of VARIETY_KEYS) t = stripTerm(t, k);
  t = t.replace(
    /\b(washed|natural|naturals|honey|anaerobic|carbonic|maceration|thermal|shock|co-?ferment(ed)?|process(ed)?|light|medium|dark|roast|omni|espresso|filter|single|origin|coffee|lot|micro|microlot)\b/g,
    ' ',
  );
  return t.replace(/[^a-z]/g, '');
}

export function findName(lines: Line[], skip: Set<number>): string | undefined {
  const usable = lines.filter((l) => {
    if (skip.has(l.i)) return false;
    const letters = l.raw.replace(/[^\p{L}]/gu, '').length;
    const digits = l.raw.replace(/\D/g, '').length;
    if (letters < 3 || digits > letters) return false;
    if (l.raw.length > 42 || l.raw.split(/\s+/).length > 6) return false;
    if (GENERIC_LINE.test(cleanValue(l.f)) || NOT_NAME.test(l.f) || ANY_LABEL.test(l.raw)) return false;
    return true;
  });
  const pickLargest = (ls: Line[]) => {
    if (!ls.length) return undefined;
    const maxH = Math.max(...ls.map((l) => l.h));
    if (maxH <= 0) return ls[0];
    // Biggest type wins; near-ties go to the higher line
    return ls.find((l) => l.h >= maxH * 0.92);
  };
  const tier1 = usable.filter((l) => leftover(l.f).length >= 3);
  // Lines made only of field words ("Panama Geisha") are a fallback; a single word ("Ethiopia") is not a name
  const tier2 = usable.filter((l) => leftover(l.f).length < 3 && l.f.trim().split(/\s+/).length >= 2);
  const best = pickLargest(tier1) ?? pickLargest(tier2);
  return best ? smartCase(cleanValue(best.raw)) : undefined;
}

// ------------------------------------------------------------------------ main

/** Read bean fields out of recognised label text. Only fields it found are returned. */
export function parseLabel(ocr: LabelOcr, today: Date = new Date()): LabelFields {
  const lines = toLines(ocr);
  if (!lines.length) return {};
  const out: LabelFields = {};

  const notes = findTastingNotes(lines);
  const date = findRoastDate(lines, today);
  const elev = findElevation(lines);
  const origin = findOrigin(lines);
  const proc = findProcess(lines, notes.lines);
  const variety = findVarietal(lines, notes.lines);
  const roastLevel = findRoastLevel(lines, notes.lines);

  const taken = new Set<number>([...notes.lines, ...date.lines, ...elev.lines, ...origin.lines, ...proc.lines, ...variety.lines]);
  const roaster = findRoaster(lines, taken);
  if (roaster.line !== undefined) taken.add(roaster.line);
  const name = findName(lines, taken);

  if (name) out.name = name;
  if (roaster.value) out.roaster = roaster.value;
  if (origin.origin) out.origin = origin.origin;
  if (origin.region) out.region = origin.region;
  if (variety.value) out.varietal = variety.value;
  if (proc.value) out.process = proc.value;
  if (roastLevel) out.roastLevel = roastLevel;
  if (date.value) out.roastDate = date.value;
  if (notes.value) out.tastingNotes = notes.value;
  if (elev.value) out.elevationMeters = elev.value;
  return out;
}

/** True when parseLabel found at least one field. */
export const foundAnything = (f: LabelFields) => Object.values(f).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== ''));
