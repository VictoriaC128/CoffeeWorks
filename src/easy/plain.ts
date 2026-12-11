// Plain words for Easy mode: what each method is, what each step means,
// and amounts a beginner can picture. Stored values never change.
import { BrewStep, CoffeeCategory } from '../types/coffee';

export const METHOD_INFO: Record<CoffeeCategory, { name: string; blurb: string }> = {
  filter: { name: 'Pour-over', blurb: 'Clean, light cup' },
  espresso: { name: 'Espresso', blurb: 'Short and strong' },
  manual_lever: { name: 'Lever espresso', blurb: 'Espresso by hand' },
  moka_stovetop: { name: 'Moka pot', blurb: 'Strong, on the stove' },
  immersion: { name: 'AeroPress', blurb: 'Smooth, easy to get right' },
  singaporean_kopi: { name: 'Kopi', blurb: 'Rich, sweet, local style' },
  other: { name: 'Other', blurb: 'Your own way' },
};

/** "about 2 heaped tablespoons" (a heaped tablespoon of ground coffee ≈ 7 g). */
export function tablespoons(grams: number): string {
  const t = Math.round((grams / 7) * 2) / 2;
  if (t <= 0.5) return 'About half a heaped tablespoon';
  if (t === 1) return 'About 1 heaped tablespoon';
  return `About ${String(t).replace('.5', '½')} heaped tablespoons`;
}

export type GrindBand = 'extra-fine' | 'fine' | 'medium-fine' | 'medium' | 'medium-coarse' | 'coarse' | 'extra-coarse';

export const GRIND_WORDS: Record<GrindBand, { name: string; like: string; for: string }> = {
  'extra-fine': { name: 'Extra fine', like: 'like flour', for: 'Turkish coffee' },
  fine: { name: 'Fine', like: 'like powdered sugar', for: 'espresso, moka pot' },
  'medium-fine': { name: 'Medium-fine', like: 'like table salt', for: 'pour-over cones' },
  medium: { name: 'Medium', like: 'like sand', for: 'flat drippers, AeroPress' },
  'medium-coarse': { name: 'Medium-coarse', like: 'like rough sand', for: 'Chemex, Clever' },
  coarse: { name: 'Coarse', like: 'like sea salt', for: 'French press, kopi sock' },
  'extra-coarse': { name: 'Extra coarse', like: 'like cracked pepper', for: 'cold brew' },
};

const ORDER: GrindBand[] = ['extra-fine', 'fine', 'medium-fine', 'medium', 'medium-coarse', 'coarse', 'extra-coarse'];
export const bandIndex = (b: GrindBand) => ORDER.indexOf(b);

/** Grind band from the recipe's microns, or from the method when no microns are set. */
export function grindBand(cat: CoffeeCategory, microns?: number): GrindBand {
  if (microns && microns > 0) {
    if (microns < 200) return 'extra-fine';
    if (microns < 450) return 'fine';
    if (microns < 700) return 'medium-fine';
    if (microns < 850) return 'medium';
    if (microns < 1000) return 'medium-coarse';
    if (microns < 1300) return 'coarse';
    return 'extra-coarse';
  }
  switch (cat) {
    case 'espresso': case 'manual_lever': case 'moka_stovetop': return 'fine';
    case 'filter': return 'medium-fine';
    case 'immersion': return 'medium';
    case 'singaporean_kopi': return 'coarse';
    default: return 'medium';
  }
}

export function waterWords(tempC: number): string {
  if (tempC >= 98) return 'Freshly boiled';
  if (tempC >= 94) return 'Just off the boil';
  if (tempC >= 90) return 'Off the boil, wait about 30 seconds';
  if (tempC >= 85) return 'Off the boil, wait about 1 minute';
  return 'Off the boil, wait about 2 minutes';
}

/** The one prep line before the timer starts. */
export function setupWords(cat: CoffeeCategory): { title: string; how: string } {
  switch (cat) {
    case 'espresso': return { title: 'Fill the basket, spread it flat, press it down', how: 'Tap the side so the coffee lies flat, press it level, then lock the handle into the machine.' };
    case 'manual_lever': return { title: 'Warm the lever, fill and press the basket', how: 'Rinse it with hot water first so it stays warm, then fill, level and press the coffee.' };
    case 'moka_stovetop': return { title: 'Water in the bottom, coffee in the funnel', how: 'Fill the base with hot water up to the little valve. Fill the funnel with coffee, level it, but don’t press it.' };
    case 'immersion': return { title: 'Paper in the cap, rinse it', how: 'Rinse the paper with hot water, set the brewer on your cup on the scale and press zero.' };
    case 'singaporean_kopi': return { title: 'Coffee in the sock, over the pot', how: 'Put the ground coffee in the cloth sock and hang it in the pot.' };
    default: return { title: 'Paper in, rinse with hot water', how: 'Then put the cup on the scale and press zero.' };
  }
}

/** A short title and one sentence for a brewing step. */
export function stepWords(step: BrewStep, cat: CoffeeCategory, weight?: string): { title: string; how: string } {
  const n = step.name.toLowerCase();
  const to = weight ? ` Stop when the scale reads ${weight}.` : '';
  if (cat === 'espresso' || cat === 'manual_lever') {
    if (step.action === 'wait' || n.includes('pre-inf')) return { title: 'Let the coffee soak', how: 'Low pressure wets the coffee evenly first. Watch for the first drops.' };
    if (n.includes('ramp') || n.includes('peak')) return { title: cat === 'manual_lever' ? 'Pull the lever down' : 'Let the shot run', how: 'Pressure goes up and the coffee starts to flow.' };
    if (weight) return { title: 'Watch the cup fill', how: `Stop the shot when the scale reads ${weight}.` };
    return { title: 'Let the shot run', how: 'Keep an eye on the colour; it turns pale near the end.' };
  }
  if (n.includes('bloom')) return { title: 'Wet the coffee and wait', how: `Pour just enough to wet all the coffee, then give it a gentle swirl. It bubbles as it lets out gas.${to}` };
  switch (step.action) {
    case 'pour': case 'pour_swirl': return { title: 'Pour slowly in circles', how: `Start in the middle and spiral outwards.${to}` };
    case 'drawdown': return { title: 'Wait and let it drip', how: 'Nothing to do. The water drains through the coffee.' };
    case 'wait': return { title: cat === 'moka_stovetop' ? 'Coffee is coming out' : 'Let it steep', how: cat === 'moka_stovetop' ? 'Turn the heat right down. Take it off when it starts to gurgle.' : `Leave it to brew.${to}` };
    case 'heat': return { title: 'Heat it gently', how: 'Medium heat, lid open, until coffee starts to rise.' };
    case 'press': return { title: 'Press down slowly', how: 'Push gently and steadily. Stop when you hear a hiss.' };
    case 'stir': return { title: 'Stir the cup', how: 'Mix in the sugar or milk.' };
    case 'swirl': return { title: 'Swirl gently', how: 'Give the brewer a gentle swirl so the bed is flat.' };
    case 'dip': return { title: 'Lift and dip the sock', how: 'Lift the sock out and dip it back in three times.' };
    default: return { title: step.name, how: step.notes || 'Follow the step, then wait for the bell.' };
  }
}

/** One tip from how it tasted. */
export function tasteTip(t: 'sour' | 'right' | 'bitter'): { head: string; body: string; sub: string } {
  if (t === 'sour') return { head: 'Easy fix', body: 'Grind a little finer next time.', sub: 'Sour or thin means the water ran through too fast. Finer coffee slows it down.' };
  if (t === 'bitter') return { head: 'Easy fix', body: 'Grind a little coarser next time.', sub: 'Bitter or dry means the water took too much out. Coarser coffee lets it run faster.' };
  return { head: 'Nice. We’ll remember this', body: 'Same again next time.', sub: 'If it tastes sour next time, grind a little finer. If bitter, a little coarser.' };
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.';
}
