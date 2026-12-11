export type CoffeeCategory =
  | 'espresso'         // 1. Benchtop / Electric Espresso
  | 'manual_lever'     // 2. Manual Lever & Alternative Pressure
  | 'moka_stovetop'    // 3. Stovetop & Moka Pot
  | 'filter'           // 4. Modern Filter Coffee (V60, Orea, UFO, Chemex, Pulsar, Ceramic)
  | 'immersion'        // 5. Immersion (AeroPress, French Press, Cold Brew)
  | 'singaporean_kopi' // 6. Traditional Singaporean Kopi (Nanyang Coffee)
  | 'other';           // 7. The user's own methods kept outside the six (siphon, cold brew, Turkish...)

export type RoastLevel =
  | 'light'
  | 'med_light'
  | 'medium'
  | 'med_dark'
  | 'dark'
  | 'nanyang_wok';

export type ProcessMethod =
  | 'washed'
  | 'natural'
  | 'honey'
  | 'anaerobic_fermentation'
  | 'carbonic_maceration'
  | 'thermal_shock'
  | 'co_fermented'
  | 'traditional_butter_sugar_roast'
  | 'other';

export interface Bean {
  id: string;
  name: string;
  roaster: string;
  origin: string;
  region?: string;
  varietal?: string;
  elevationMeters?: number;
  roastLevel: RoastLevel;
  processMethod: ProcessMethod;
  /** Notes printed on the bag / from the seller */
  tastingNotes: string[];
  /** What the user tastes in this bean */
  userNotes?: string[];
  /** Photo of the bag (file URI on the device) */
  photoPath?: string;
  aroma: string;
  roastDate: string; // YYYY-MM-DD
  degassingDaysIdeal?: number;
  notes?: string;
}

export type WaterType = 'tap' | 'bottled_spring' | 'remineralized_ro' | 'filtration_jug' | 'other' | string;

export interface WaterProfile {
  id: string;
  name: string;
  type: WaterType;
  countryRegion: string;
  tdsPpm: number;
  ghPpm: number; // General Hardness (Ca/Mg)
  khPpm: number; // Carbonate Hardness / Alkalinity buffer
  ph?: number;
  description: string;
}

export interface BasketSpec {
  brand: string;
  sizeGrams: string; // e.g. "18g", "20g", "7g-10g", "22g-24g", "custom"
  diameterMm: string; // "58.5mm", "54mm", "53mm", "51mm", "49mm", "custom"
}

export interface PuckPrepTools {
  wdt: boolean;
  wdtNeedleSize?: string; // e.g. "0.25mm", "0.35mm", "Subminimal Flick", custom
  distributor: boolean;
  tamperType: 'calibrated_30lb' | 'calibrated_25lb' | 'traditional_flat' | 'electronic_puqpress' | 'force_tamper' | 'other';
  tamperCustomLabel?: string;
  puckScreen: boolean;
  puckScreenThickness?: string; // "0.2mm Sworks", "0.8mm Normcore", "1.7mm Mesh", custom
  bottomPaperFilter: boolean;
  topPaperFilter: boolean;
}

export interface GearProfile {
  id: string;
  name: string;
  category: CoffeeCategory;
  machineModel: string;
  grinderModel: string;
  // Espresso / Lever specific
  hasFlowControl?: boolean;
  hasPreInfusion?: boolean;
  basketSpec?: BasketSpec;
  basketType?: string; // e.g. "Wafo Spirit", "Weber Unibasket", "Pullman 876", "VST 18g"
  portafilter?: string; // e.g. "MHW-3BOMBER 58mm Bottomless", "Pesado 58.5 Bottomless", "Lelit OEM Double Spout"
  showerScreen?: string; // e.g. "Pesado High-Extraction Screen", "IKAPE 58.5mm Stainless Screen", "IMS E61 200 NT"
  puckPrep: PuckPrepTools;
  // Filter specific
  dripperModel?: string; // "Orea V4 Modular", "UFO Dripper", "NextLevel Pulsar", "Graycano", "V60 02"
  filterPaperType?: string; // "Sibarist FAST Flat", "Cafec Abaca", "Sibarist UFO", "Kyuemon Ceramic"
  isCeramicFilter?: boolean;
  hasImmersionValve?: boolean; // Hario Switch, Pulsar, Clever
  usesNegotiator?: boolean; // Orea Negotiator
}

export interface PourStage {
  id: string;
  name: string;
  targetWeightGrams: number;
  startTimeSeconds: number;
  durationSeconds: number;
  isImmersionClosed?: boolean;
  agitation?: 'swirl' | 'stir' | 'melodrip' | 'gentle_pour' | 'center_pour' | 'other';
  notes?: string;
}

/** What the barista does during a step. */
export type StepAction = 'pour' | 'pour_swirl' | 'swirl' | 'stir' | 'wait' | 'drawdown' | 'press' | 'heat' | 'dip' | 'other';

/**
 * One timed step of a brew. Recipes may carry their own `customSteps`;
 * otherwise steps are derived from `pourStages` or the discipline's defaults.
 */
export interface BrewStep {
  id: string;
  name: string;
  durationSeconds: number;
  /** Pour-to / yield-to weight on the scale at the end of the step. */
  targetWeightGrams?: number;
  action?: StepAction;
  /** Espresso and lever: what the machine is holding during the step. */
  control?: 'pressure' | 'flow';
  /** Bar for pressure, ml/s for flow. */
  target?: number;
  endsWhen?: 'time' | 'weight' | 'first_drops' | 'valve';
  notes?: string;
}

/** One line of the prep checklist (puck prep, rinse, kettle...). */
export interface PrepItem {
  id: string;
  name: string;
  tool: string;
  setting?: string;
  use: boolean;
}

/**
 * A brew method the user made. It lives under one of the six main methods
 * (sharing its colour and behaviour) or in its own "Others" group.
 */
export interface CustomMethod {
  id: string;
  name: string;
  /** Main method it belongs to, or 'other' to keep it in the Others group. */
  parent: CoffeeCategory;
  /** Others only: is the scale reading water poured, or coffee in the cup? */
  measures?: 'water' | 'cup';
  /** Others only: show the pressure-profile step editor. */
  pressure?: boolean;
  /** Starting steps for new recipes of this method. */
  steps?: BrewStep[];
  notes?: string;
  createdAt: string;
}

export interface KopiCustomization {
  style: 'kopi' | 'kopi_o' | 'kopi_c' | 'kopi_kosong' | 'kopi_o_kosong' | 'kopi_c_kosong' | 'other';
  strength: 'standard' | 'gao' | 'po' | 'di_lo';
  isIced: boolean;
  condensedMilkGrams: number;
  evaporatedMilkGrams: number;
  sugarGrams: number;
  hotWaterMl: number;
  coffeeEssenceMl: number;
}

export interface Recipe {
  id: string;
  title: string;
  category: CoffeeCategory;
  beanId?: string;
  gearId?: string;
  waterProfileId?: string;
  
  doseGrams: number;
  yieldGrams: number;
  ratio: number; // yield / dose
  waterTempC: number;
  grindSetting: string;
  grindMicrons?: number;
  
  // Espresso / Pressure
  preInfusionSeconds?: number;
  preInfusionPressureBar?: number;
  targetTotalTimeSeconds: number;
  targetFlowRateGs?: number; // calculated target g/s
  
  // Extraction Targets
  targetTdsPercent?: number; // e.g. 9.5% for espresso, 1.4% for filter
  targetExtractionYieldPercent?: number; // e.g. 20.5%
  
  // Filter Pour schedule
  pourStages?: PourStage[];
  
  // Singaporean Kopi formulation
  kopiSpecs?: KopiCustomization;
  
  basketSpec?: BasketSpec;
  portafilter?: string;
  showerScreen?: string;
  /** The user's own steps and timings; replaces the preset schedule when present. */
  customSteps?: BrewStep[];
  /** Old prep snapshot (tool names copied from Gear). Kept for reading older data. */
  prepItems?: PrepItem[];
  /** The user's per-recipe prep choices, keyed by prep item id; tool names always come live from the rig. */
  prepChoices?: Record<string, { use: boolean; setting?: string }>;
  /** Recipe this one was copied from ("my version"). */
  baseRecipeId?: string;
  /** A one-off variant (e.g. a Drink Lab base) that isn't saved in the vault. */
  isAdHoc?: boolean;
  /** The user's own brew method this recipe uses (see CustomMethod). */
  methodId?: string;
  isDefault?: boolean; // Set as default recipe for this category
  notes: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SensoryRating {
  overall: number; // 1 to 5
  acidity: number; // 1 to 5
  sweetness: number; // 1 to 5
  bitterness: number; // 1 to 5
  body: number; // 1 to 5
  verdict: 'under_extracted' | 'balanced' | 'over_extracted' | 'channeling' | 'stalled';
}

export interface BrewSession {
  id: string;
  recipeId: string;
  recipeTitle: string;
  category: CoffeeCategory;
  beanName: string;
  timestamp: string; // ISO date-time string
  formattedDateTime?: string; // Formatted date and time string e.g. "19 Nov 2026, 4:15:30 PM"
  toolsUsed?: {
    machine?: string;
    grinder?: string;
    water?: string;
    tamper?: string;
    puckScreen?: string;
    portafilter?: string;
    showerScreen?: string;
    basket?: string;
    paper?: string;
    dripper?: string;
    dispersion?: string;
  };
  
  actualDoseGrams: number;
  actualYieldGrams: number;
  actualRatio: number;
  
  actualPreInfusionSeconds?: number;
  actualTotalTimeSeconds: number;
  actualFlowRateGs: number; // yield / totalTime
  
  refractometerTdsPercent?: number;
  calculatedExtractionYieldPercent?: number;
  
  sensory: SensoryRating;
  sensoryNotes: string;
  dialInAdvice: string[];

  // Added with the Roaster's Label redesign (optional for older sessions)
  beanId?: string;
  grindSetting?: string;
  waterTempC?: number;
  /** Water used, in grams (1 ml ≈ 1 g). */
  waterGrams?: number;
  pourNotes?: string;
  flavourTags?: string[];
  stepTimes?: { name: string; plannedSeconds: number; actualSeconds: number }[];
  prepUsed?: { name: string; tool: string; use: boolean }[];
  /** Photo of the finished brew (file URI on the device) */
  photoPath?: string;
}

export interface CategoryToolSelections {
  machineModel?: string;
  grinderModel?: string;
  waterProfileId?: string;
  dripperModel?: string;
  filterPaperType?: string;
  basketBrand?: string;
  basketSize?: string;
  basketDiameter?: string;
  portafilter?: string;
  showerScreen?: string;
  wdtTool?: string;
  tamperTool?: string;
  puckScreenTool?: string;
  dispersionTool?: string;
  doseGrams?: number;
  yieldGrams?: number;
  waterTempC?: number;
  grindSetting?: string;
  grindMicrons?: number;
  updatedAt?: string;
}

export interface SetupChangeLog {
  id: string;
  timestamp: string; // ISO date-time string
  formattedDateTime: string; // e.g. "19 Nov 2026, 4:15:30 PM"
  category: CoffeeCategory;
  summary: string;
  selections: CategoryToolSelections;
}

export interface UserPreferences {
  primaryCategory: CoffeeCategory;
  defaultRecipePerCategory: Partial<Record<CoffeeCategory, string>>;
  hasCompletedOnboarding: boolean;
  /** Favourite brewing methods, in order, chosen in first-start setup */
  favouriteCategories?: CoffeeCategory[];
  lastUsedToolsPerCategory?: Partial<Record<CoffeeCategory, CategoryToolSelections>>;
  setupHistory?: SetupChangeLog[];
}

export type DrinkFamily =
  | 'espresso_black'
  | 'espresso_milk'
  | 'iced_cold'
  | 'traditional_heritage'
  | 'specialty_fusion';

export interface CoffeeDrinkRecipe {
  id: string;
  name: string;
  italianOrAltName?: string;
  family: DrinkFamily;
  description: string;
  defaultServingMl: number; // e.g. 180ml
  defaultCupOz: number; // e.g. 6 oz
  
  // Exact Coffee Base
  coffeeBase: {
    name: string; // e.g. "Double Espresso (Doppio)"
    doseGrams: number; // e.g. 18g
    yieldGrams: number; // e.g. 36g
    ratio: number; // e.g. 2.0
    brewType: CoffeeCategory;
  };

  // Exact Water
  water: {
    amountMl: number; // 0 if none
    type: 'hot_water' | 'cold_water' | 'tonic_water' | 'soda_water' | 'none' | string;
    description?: string;
  };

  // Exact Milk
  milk: {
    amountMl: number; // 0 if none
    type: 'whole_steamed' | 'microfoam' | 'cold_whole' | 'heavy_cream' | 'condensed_milk' | 'evaporated_milk' | 'oat_steamed' | 'frothed_cold_foam' | 'none' | string;
    foamThicknessMm?: number;
    steamingTempC?: number;
    description?: string;
  };

  // Exact Ice
  ice: {
    amountGrams: number; // 0 if hot
    cubesCount?: number;
    type: 'cubes' | 'crushed' | 'large_clear_sphere' | 'flash_brew_bed' | 'none';
    description?: string;
  };

  // Sweeteners & Additions
  additions?: {
    name: string;
    amount: number;
    unit: 'g' | 'ml' | 'scoop' | 'wedge' | 'stick' | 'dash';
    description?: string;
  }[];

  glassware: string;
  servingTemp: 'hot' | 'iced' | 'chilled_layered' | 'room_temp';
  assemblySteps: string[];
  baristaTips: string;
  tags: string[];
  isFavorite?: boolean;
}
