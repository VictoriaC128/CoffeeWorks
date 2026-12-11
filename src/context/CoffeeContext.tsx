import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  Bean,
  GearProfile,
  WaterProfile,
  Recipe,
  BrewSession,
  CoffeeCategory,
  UserPreferences,
  CoffeeDrinkRecipe,
  CategoryToolSelections,
  SetupChangeLog,
  CustomMethod,
} from '../types/coffee';
import { PRESET_BEANS } from '../data/presetBeans';
import { PRESET_GEARS } from '../data/presetGear';
import { PRESET_WATER_PROFILES } from '../data/presetWater';
import { DEFAULT_RECIPES } from '../data/defaultRecipes';
import { COFFEE_DRINKS_CATALOG } from '../data/coffeeDrinksCatalog';
import { loadKey, saveKey } from '../platform/storage';
import { nextFreeName, stripToolTags } from '../brew/names';
import { useSettings } from '../settings/SettingsContext';

interface CoffeeContextType {
  activeCategory: CoffeeCategory | 'all';
  setActiveCategory: (cat: CoffeeCategory | 'all') => void;

  userPreferences: UserPreferences;
  setUserPreferences: React.Dispatch<React.SetStateAction<UserPreferences>>;
  setDefaultRecipeForCategory: (cat: CoffeeCategory, recipeId: string) => void;

  customVariables: Record<string, string[]>;
  addCustomVariable: (group: string, label: string) => void;
  
  beans: Bean[];
  gearProfiles: GearProfile[];
  waterProfiles: WaterProfile[];
  recipes: Recipe[];
  coffeeDrinks: CoffeeDrinkRecipe[];
  sessions: BrewSession[];

  // The user's own brew methods (under a main method, or in Others)
  customMethods: CustomMethod[];
  addCustomMethod: (m: Omit<CustomMethod, 'id' | 'createdAt'>) => CustomMethod;
  updateCustomMethod: (id: string, updates: Partial<CustomMethod>) => void;
  deleteCustomMethod: (id: string) => void;

  // Selected Recipe for brewing
  selectedRecipeForBrew: Recipe | null;
  setSelectedRecipeForBrew: (recipe: Recipe | null) => void;

  // Coffee Drinks CRUD
  addCoffeeDrink: (drink: Omit<CoffeeDrinkRecipe, 'id'>) => CoffeeDrinkRecipe;
  updateCoffeeDrink: (id: string, updates: Partial<CoffeeDrinkRecipe>) => void;
  deleteCoffeeDrink: (id: string) => void;
  duplicateCoffeeDrink: (id: string, newName?: string) => CoffeeDrinkRecipe;

  // Bean CRUD
  addBean: (bean: Omit<Bean, 'id'>) => Bean;
  updateBean: (id: string, updates: Partial<Bean>) => void;
  deleteBean: (id: string) => void;

  // Gear CRUD
  addGear: (gear: Omit<GearProfile, 'id'>) => GearProfile;
  updateGear: (id: string, updates: Partial<GearProfile>) => void;
  deleteGear: (id: string) => void;

  // Water CRUD
  addWaterProfile: (water: Omit<WaterProfile, 'id'>) => WaterProfile;
  updateWaterProfile: (id: string, updates: Partial<WaterProfile>) => void;
  deleteWaterProfile: (id: string) => void;

  // Recipe CRUD
  addRecipe: (recipe: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>) => Recipe;
  updateRecipe: (id: string, updates: Partial<Recipe>, createNewRevision?: boolean) => Recipe | void;
  deleteRecipe: (id: string) => void;
  recipesUsing: (kind: 'bean' | 'gear' | 'water', id: string) => Recipe[];
  duplicateRecipe: (id: string, newTitle?: string) => Recipe;

  // Previous Tool Selections per Category (Start with previous selections)
  updateLastUsedTools: (category: CoffeeCategory, tools: Partial<CategoryToolSelections>) => void;
  getLastUsedTools: (category: CoffeeCategory) => CategoryToolSelections | undefined;
  recordSetupChange: (category: CoffeeCategory, summary: string, selections: CategoryToolSelections) => void;

  // Session Logging
  logBrewSession: (session: Omit<BrewSession, 'id' | 'timestamp'>) => BrewSession;
  deleteSession: (id: string) => void;

  // Calculations
  calculateExtractionYield: (dose: number, yieldAmount: number, tdsPercent: number) => number;
  calculateFlowRate: (yieldAmount: number, seconds: number) => number;
  getDialInAdvice: (
    category: CoffeeCategory,
    timeSeconds: number,
    targetTimeSeconds: number,
    flowRateGs: number,
    targetFlowRateGs: number | undefined,
    eyPercent?: number,
    verdict?: string
  ) => string[];

  // Export & Import
  exportDataAsJSON: () => string;
  importDataFromJSON: (jsonString: string) => boolean;
  resetToDefaults: () => void;
}

const STORAGE_KEYS = {
  BEANS: 'coffeeworks_beans_v2',
  GEAR: 'coffeeworks_gear_v2',
  WATER: 'coffeeworks_water_v2',
  RECIPES: 'coffeeworks_recipes_v2',
  DRINKS: 'coffeeworks_drinks_v2',
  SESSIONS: 'coffeeworks_sessions_v2',
  PREFERENCES: 'coffeeworks_preferences_v2',
  CUSTOM_VARS: 'coffeeworks_custom_vars_v2',
  METHODS: 'coffeeworks_methods_v1',
};

const DEFAULT_PREFERENCES: UserPreferences = {
  primaryCategory: 'filter',
  defaultRecipePerCategory: {
    espresso: 'recipe-espresso-modern-flow',
    manual_lever: 'recipe-lever-flair-pressure-profile',
    moka_stovetop: 'recipe-moka-9barista-crema',
    filter: 'recipe-filter-orea-apex-fast',
    immersion: 'recipe-aeropress-inverted-championship',
    singaporean_kopi: 'recipe-kopi-singaporean-gao',
  },
  hasCompletedOnboarding: false,
  lastUsedToolsPerCategory: {
    espresso: {
      machineModel: 'Lelit Bianca V3',
      grinderModel: 'Option-O Lagom P64',
      waterProfileId: 'water-tww-espresso',
      basketBrand: 'MHW-3BOMBER DEX / Sniper High-Flow Basket (58.5mm)',
      basketSize: '20g-22g',
      basketDiameter: '58.5mm',
      portafilter: 'MHW-3BOMBER 58mm Bottomless',
      showerScreen: 'Pesado High-Extraction Screen',
      tamperTool: 'MHW-3BOMBER Flash Constant Pressure Tamper (30 lbs / Auto-Leveling)',
      puckScreenTool: '0.8mm MHW-3BOMBER Titanium Coated Contact Puck Screen',
      wdtTool: 'MHW-3BOMBER Cyclone Needle WDT Tool (0.25mm / 0.4mm Needles)',
      doseGrams: 18.0,
      yieldGrams: 40.0,
      waterTempC: 93,
      grindSetting: '1.4',
    },
    filter: {
      dripperModel: 'Orea V4 Modular (Apex Base)',
      grinderModel: 'Fellow Ode Gen 2',
      filterPaperType: 'Sibarist FAST Flat',
      dispersionTool: 'Kettle Direct Pour',
      doseGrams: 15.0,
      yieldGrams: 250.0,
      waterTempC: 92,
      grindSetting: '5.1',
    },
    manual_lever: {
      machineModel: 'Flair 58+',
      grinderModel: 'Zerno Z1',
      tamperTool: 'MHW-3BOMBER Flash Constant Pressure Tamper (30 lbs / Auto-Leveling)',
      puckScreenTool: '0.8mm MHW-3BOMBER Titanium Coated Contact Puck Screen',
      basketBrand: 'Weber Workshops Unibasket',
      portafilter: 'Flair 58 Bottomless',
      showerScreen: 'IMS E61 200 IM',
      doseGrams: 18.0,
      yieldGrams: 45.0,
      waterTempC: 95,
      grindSetting: '2.2',
    },
    moka_stovetop: {
      machineModel: '9Barista Twin Boiler 9-Bar Stovetop',
      grinderModel: '1Zpresso J-Ultra',
      doseGrams: 18.0,
      yieldGrams: 36.0,
      waterTempC: 99,
      grindSetting: '1.1.5',
    },
    singaporean_kopi: {
      machineModel: 'Long-Spout Stainless Kettle + Flannel Cloth Sock',
      grinderModel: 'Commercial Coarse Roller Mill / Mortar Grind',
      doseGrams: 22.0,
      yieldGrams: 110.0,
      waterTempC: 98,
      grindSetting: 'Coarse',
    },
    immersion: {
      machineModel: 'AeroPress Clear',
      grinderModel: 'Baratza Encore ESP',
      doseGrams: 18.0,
      yieldGrams: 200.0,
      waterTempC: 90,
      grindSetting: 'Medium-Fine',
    },
  },
  setupHistory: [],
};

const CoffeeContext = createContext<CoffeeContextType | undefined>(undefined);

export const CoffeeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [activeCategory, setActiveCategory] = useState<CoffeeCategory | 'all'>('all');

  const [userPreferences, setUserPreferences] = useState<UserPreferences>(() => {
    return loadKey(STORAGE_KEYS.PREFERENCES, DEFAULT_PREFERENCES);
  });

  const [customVariables, setCustomVariables] = useState<Record<string, string[]>>(() => {
    return loadKey(STORAGE_KEYS.CUSTOM_VARS, {});
  });

  // Persistent States
  const [beans, setBeans] = useState<Bean[]>(() => {
    return loadKey(STORAGE_KEYS.BEANS, PRESET_BEANS);
  });

  const [gearProfiles, setGearProfiles] = useState<GearProfile[]>(() => {
    return loadKey(STORAGE_KEYS.GEAR, PRESET_GEARS);
  });

  const [waterProfiles, setWaterProfiles] = useState<WaterProfile[]>(() => {
    return loadKey(STORAGE_KEYS.WATER, PRESET_WATER_PROFILES);
  });

  const [recipes, setRecipes] = useState<Recipe[]>(() => {
    // Notes used to carry "[Machine: …]" tags; tools live in Gear now, so clean them out once
    return loadKey(STORAGE_KEYS.RECIPES, DEFAULT_RECIPES).map(r => (r.notes && /\[(Machine|Grinder|Portafilter|Shower Screen|Dripper|Paper): /.test(r.notes) ? { ...r, notes: stripToolTags(r.notes) } : r));
  });

  const [coffeeDrinks, setCoffeeDrinks] = useState<CoffeeDrinkRecipe[]>(() => {
    return loadKey(STORAGE_KEYS.DRINKS, COFFEE_DRINKS_CATALOG);
  });

  const [sessions, setSessions] = useState<BrewSession[]>(() => {
    return loadKey(STORAGE_KEYS.SESSIONS, []);
  });

  const appSettings = useSettings();
  const [customMethods, setCustomMethods] = useState<CustomMethod[]>(() => loadKey(STORAGE_KEYS.METHODS, [] as CustomMethod[]));

  const [selectedRecipeForBrew, setSelectedRecipeForBrew] = useState<Recipe | null>(() => {
    const prefCat = userPreferences.primaryCategory || 'filter';
    const defId = userPreferences.defaultRecipePerCategory[prefCat];
    return recipes.find(r => r.id === defId) || recipes[0];
  });

  // Save to LocalStorage on updates
  useEffect(() => {
    saveKey(STORAGE_KEYS.PREFERENCES, JSON.stringify(userPreferences));
  }, [userPreferences]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.CUSTOM_VARS, JSON.stringify(customVariables));
  }, [customVariables]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.BEANS, JSON.stringify(beans));
  }, [beans]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.GEAR, JSON.stringify(gearProfiles));
  }, [gearProfiles]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.WATER, JSON.stringify(waterProfiles));
  }, [waterProfiles]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.RECIPES, JSON.stringify(recipes));
  }, [recipes]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.DRINKS, JSON.stringify(coffeeDrinks));
  }, [coffeeDrinks]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    saveKey(STORAGE_KEYS.METHODS, JSON.stringify(customMethods));
  }, [customMethods]);

  const addCustomMethod = (data: Omit<CustomMethod, 'id' | 'createdAt'>) => {
    const m: CustomMethod = { ...data, id: `method-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: new Date().toISOString() };
    setCustomMethods(prev => [...prev, m]);
    return m;
  };

  const updateCustomMethod = (id: string, updates: Partial<CustomMethod>) => {
    const current = customMethods.find(m => m.id === id);
    setCustomMethods(prev => prev.map(m => (m.id === id ? { ...m, ...updates } : m)));
    // Recipes follow their method when it moves to another group
    if (current && updates.parent && updates.parent !== current.parent) {
      setRecipes(prev => prev.map(r => (r.methodId === id ? { ...r, category: updates.parent! } : r)));
    }
  };

  /** Removes the method; its recipes stay in the method's group without the custom name. */
  const deleteCustomMethod = (id: string) => {
    setCustomMethods(prev => prev.filter(m => m.id !== id));
    setRecipes(prev => prev.map(r => (r.methodId === id ? { ...r, methodId: undefined } : r)));
  };

  // When active category switches, load default recipe for that category if applicable
  const handleSetActiveCategory = (cat: CoffeeCategory | 'all') => {
    setActiveCategory(cat);
    if (cat !== 'all') {
      const defaultRecipeId = userPreferences.defaultRecipePerCategory[cat];
      const match = recipes.find(r => r.id === defaultRecipeId) || recipes.find(r => r.category === cat);
      if (match) {
        setSelectedRecipeForBrew(match);
      }
    }
  };

  const setDefaultRecipeForCategory = (cat: CoffeeCategory, recipeId: string) => {
    setUserPreferences(prev => ({
      ...prev,
      defaultRecipePerCategory: {
        ...prev.defaultRecipePerCategory,
        [cat]: recipeId,
      },
    }));
  };

  const addCustomVariable = (group: string, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    setCustomVariables(prev => {
      const existing = prev[group] || [];
      if (existing.includes(trimmed)) return prev;
      return {
        ...prev,
        [group]: [trimmed, ...existing],
      };
    });
  };

  // Bean Actions
  const addBean = (beanData: Omit<Bean, 'id'>) => {
    const newBean: Bean = { ...beanData, id: `bean-${Date.now()}` };
    setBeans(prev => [newBean, ...prev]);
    return newBean;
  };

  const updateBean = (id: string, updates: Partial<Bean>) => {
    setBeans(prev => prev.map(b => (b.id === id ? { ...b, ...updates } : b)));
  };

  /** Removes the bean; recipes that used it brew with no bean (they never point at a missing one). */
  const deleteBean = (id: string) => {
    setBeans(prev => prev.filter(b => b.id !== id));
    setRecipes(prev => prev.map(r => (r.beanId === id ? { ...r, beanId: undefined } : r)));
    setSelectedRecipeForBrew(prev => (prev && prev.beanId === id ? { ...prev, beanId: undefined } : prev));
  };

  // Gear Actions
  const addGear = (gearData: Omit<GearProfile, 'id'>) => {
    const newGear: GearProfile = { ...gearData, id: `gear-${Date.now()}` };
    setGearProfiles(prev => [newGear, ...prev]);
    return newGear;
  };

  const updateGear = (id: string, updates: Partial<GearProfile>) => {
    setGearProfiles(prev => prev.map(g => (g.id === id ? { ...g, ...updates } : g)));
  };

  /** Removes the rig; its recipes fall back to their method's first rig. */
  const deleteGear = (id: string) => {
    setGearProfiles(prev => prev.filter(g => g.id !== id));
    setRecipes(prev => prev.map(r => (r.gearId === id ? { ...r, gearId: undefined } : r)));
    setSelectedRecipeForBrew(prev => (prev && prev.gearId === id ? { ...prev, gearId: undefined } : prev));
  };

  // Water Actions
  const addWaterProfile = (waterData: Omit<WaterProfile, 'id'>) => {
    const newWater: WaterProfile = { ...waterData, id: `water-${Date.now()}` };
    setWaterProfiles(prev => [newWater, ...prev]);
    return newWater;
  };

  const updateWaterProfile = (id: string, updates: Partial<WaterProfile>) => {
    setWaterProfiles(prev => prev.map(w => (w.id === id ? { ...w, ...updates } : w)));
  };

  /** Removes the water profile; recipes that used it show No water. */
  const deleteWaterProfile = (id: string) => {
    setWaterProfiles(prev => prev.filter(w => w.id !== id));
    setRecipes(prev => prev.map(r => (r.waterProfileId === id ? { ...r, waterProfileId: undefined } : r)));
    setSelectedRecipeForBrew(prev => (prev && prev.waterProfileId === id ? { ...prev, waterProfileId: undefined } : prev));
  };

  const getFormattedDateTime = (d = new Date()) => {
    const dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `${dateStr}, ${timeStr}`;
  };

  // Previous Tool Selections Persistence per Category
  const updateLastUsedTools = (category: CoffeeCategory, tools: Partial<CategoryToolSelections>) => {
    setUserPreferences(prev => {
      const existing = prev.lastUsedToolsPerCategory?.[category] || {};
      const timestampStr = getFormattedDateTime();
      return {
        ...prev,
        lastUsedToolsPerCategory: {
          ...prev.lastUsedToolsPerCategory,
          [category]: {
            ...existing,
            ...tools,
            updatedAt: timestampStr,
          },
        },
      };
    });
  };

  const getLastUsedTools = (category: CoffeeCategory): CategoryToolSelections | undefined => {
    return userPreferences.lastUsedToolsPerCategory?.[category];
  };

  const recordSetupChange = (category: CoffeeCategory, summary: string, selections: CategoryToolSelections) => {
    const now = new Date();
    const timestampStr = getFormattedDateTime(now);
    const logEntry: SetupChangeLog = {
      id: `setup-log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp: now.toISOString(),
      formattedDateTime: timestampStr,
      category,
      summary,
      selections,
    };
    setUserPreferences(prev => ({
      ...prev,
      setupHistory: [logEntry, ...(prev.setupHistory || [])],
    }));
  };

  // Recipe Actions (Saved separately without override, dated and time-stamped)
  const addRecipe = (recipeData: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>) => {
    const timestampStr = getFormattedDateTime();
    const newRecipe: Recipe = {
      ...recipeData,
      title: nextFreeName(recipeData.title, recipes),
      id: `recipe-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      createdAt: timestampStr,
      updatedAt: timestampStr,
    };
    setRecipes(prev => [newRecipe, ...prev]);

    // Remember last used tools for this category so new recipes start with previous selections
    updateLastUsedTools(newRecipe.category, {
      machineModel: newRecipe.gearId ? gearProfiles.find(g => g.id === newRecipe.gearId)?.machineModel : undefined,
      waterProfileId: newRecipe.waterProfileId,
      doseGrams: newRecipe.doseGrams,
      yieldGrams: newRecipe.yieldGrams,
      waterTempC: newRecipe.waterTempC,
      grindSetting: newRecipe.grindSetting,
      basketBrand: newRecipe.basketSpec?.brand,
      basketSize: newRecipe.basketSpec?.sizeGrams,
      basketDiameter: newRecipe.basketSpec?.diameterMm,
      portafilter: newRecipe.portafilter,
      showerScreen: newRecipe.showerScreen,
    });

    // If marked as default or first recipe in category, set as default
    if (newRecipe.isDefault || !userPreferences.defaultRecipePerCategory[newRecipe.category]) {
      setDefaultRecipeForCategory(newRecipe.category, newRecipe.id);
    }

    return newRecipe;
  };

  const updateRecipe = (id: string, updates: Partial<Recipe>, createNewRevision = false) => {
    const timestampStr = getFormattedDateTime();

    if (createNewRevision) {
      // Save as separate entry without override, dated and time-stamped
      const original = recipes.find(r => r.id === id);
      const revision: Recipe = {
        ...(original || {}),
        ...updates,
        id: `recipe-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        title: nextFreeName(updates.title || original?.title || 'Recipe', recipes),
        createdAt: timestampStr,
        updatedAt: timestampStr,
      } as Recipe;

      setRecipes(prev => [revision, ...prev]);

      if (revision.category) {
        updateLastUsedTools(revision.category, {
          doseGrams: revision.doseGrams,
          yieldGrams: revision.yieldGrams,
          waterTempC: revision.waterTempC,
          grindSetting: revision.grindSetting,
          basketBrand: revision.basketSpec?.brand,
          basketSize: revision.basketSpec?.sizeGrams,
          basketDiameter: revision.basketSpec?.diameterMm,
          portafilter: revision.portafilter,
          showerScreen: revision.showerScreen,
        });
      }

      if (updates.isDefault && updates.category) {
        setDefaultRecipeForCategory(updates.category, revision.id);
      }
      return revision;
    } else {
      setRecipes(prev =>
        prev.map(r => (r.id === id ? { ...r, ...updates, updatedAt: timestampStr } : r))
      );

      if (updates.category) {
        updateLastUsedTools(updates.category, {
          doseGrams: updates.doseGrams,
          yieldGrams: updates.yieldGrams,
          waterTempC: updates.waterTempC,
          grindSetting: updates.grindSetting,
          basketBrand: updates.basketSpec?.brand,
          basketSize: updates.basketSpec?.sizeGrams,
          basketDiameter: updates.basketSpec?.diameterMm,
          portafilter: updates.portafilter,
          showerScreen: updates.showerScreen,
        });
      }

      if (updates.isDefault && updates.category) {
        setDefaultRecipeForCategory(updates.category, id);
      }
    }
  };

  /**
   * Removes the recipe. If it was a method's main recipe, the next recipe of that
   * method takes over; if it was open on Brew, Brew moves to that method's main recipe.
   */
  const deleteRecipe = (id: string) => {
    const gone = recipes.find(r => r.id === id);
    const rest = recipes.filter(r => r.id !== id);
    setRecipes(rest);
    if (!gone) return;
    const cat = gone.category;
    const mainId = userPreferences.defaultRecipePerCategory[cat];
    const next = rest.find(r => r.category === cat);
    if (mainId === id) {
      setUserPreferences(prev => {
        const map = { ...prev.defaultRecipePerCategory };
        if (next) map[cat] = next.id; else delete map[cat];
        return { ...prev, defaultRecipePerCategory: map };
      });
    }
    if (selectedRecipeForBrew?.id === id) {
      const main = (mainId !== id && rest.find(r => r.id === mainId)) || next || rest[0] || null;
      setSelectedRecipeForBrew(main);
    }
  };

  /** How many recipes point at a bean, rig or water profile (for delete warnings). */
  const recipesUsing = (kind: 'bean' | 'gear' | 'water', id: string) =>
    recipes.filter(r => (kind === 'bean' ? r.beanId : kind === 'gear' ? r.gearId : r.waterProfileId) === id);

  const duplicateRecipe = (id: string, newTitle?: string) => {
    const original = recipes.find(r => r.id === id);
    if (!original) throw new Error('Recipe not found');
    const timestampStr = getFormattedDateTime();
    const forked: Recipe = {
      ...original,
      id: `recipe-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      title: nextFreeName(newTitle || original.title, recipes),
      isDefault: false,
      createdAt: timestampStr,
      updatedAt: timestampStr,
    };
    setRecipes(prev => [forked, ...prev]);
    return forked;
  };

  // Coffee Drinks CRUD
  const addCoffeeDrink = (drinkData: Omit<CoffeeDrinkRecipe, 'id'>) => {
    const newDrink: CoffeeDrinkRecipe = {
      ...drinkData,
      id: `drink-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    };
    setCoffeeDrinks(prev => [newDrink, ...prev]);
    return newDrink;
  };

  const updateCoffeeDrink = (id: string, updates: Partial<CoffeeDrinkRecipe>) => {
    setCoffeeDrinks(prev =>
      prev.map(d => (d.id === id ? { ...d, ...updates } : d))
    );
  };

  const deleteCoffeeDrink = (id: string) => {
    setCoffeeDrinks(prev => prev.filter(d => d.id !== id));
  };

  const duplicateCoffeeDrink = (id: string, newName?: string) => {
    const original = coffeeDrinks.find(d => d.id === id);
    if (!original) throw new Error('Drink recipe not found');
    const forked: CoffeeDrinkRecipe = {
      ...original,
      id: `drink-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: newName || `${original.name} (Custom)`,
    };
    setCoffeeDrinks(prev => [forked, ...prev]);
    return forked;
  };

  // Session Logging (Saved separately without override, dated and time-stamped)
  const logBrewSession = (sessionData: Omit<BrewSession, 'id' | 'timestamp'>) => {
    const now = new Date();
    const timestampStr = getFormattedDateTime(now);
    const newSession: BrewSession = {
      ...sessionData,
      id: `session-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      timestamp: now.toISOString(),
      formattedDateTime: timestampStr,
    };
    setSessions(prev => [newSession, ...prev]);

    // Save previous selections for this category
    updateLastUsedTools(sessionData.category, {
      doseGrams: sessionData.actualDoseGrams,
      yieldGrams: sessionData.actualYieldGrams,
      tamperTool: sessionData.toolsUsed?.tamper,
      puckScreenTool: sessionData.toolsUsed?.puckScreen,
      portafilter: sessionData.toolsUsed?.portafilter,
      showerScreen: sessionData.toolsUsed?.showerScreen,
      machineModel: sessionData.toolsUsed?.machine,
      grinderModel: sessionData.toolsUsed?.grinder,
      waterProfileId: sessionData.toolsUsed?.water,
    });

    return newSession;
  };

  const deleteSession = (id: string) => {
    setSessions(prev => prev.filter(s => s.id !== id));
  };

  // Calculations
  const calculateExtractionYield = (dose: number, yieldAmount: number, tdsPercent: number) => {
    if (!dose || dose <= 0) return 0;
    return Number(((yieldAmount * tdsPercent) / dose).toFixed(2));
  };

  const calculateFlowRate = (yieldAmount: number, seconds: number) => {
    if (!seconds || seconds <= 0) return 0;
    return Number((yieldAmount / seconds).toFixed(2));
  };

  // Dial-in Diagnostic Engine
  const getDialInAdvice = (
    category: CoffeeCategory,
    timeSeconds: number,
    targetTimeSeconds: number,
    flowRateGs: number,
    targetFlowRateGs: number | undefined,
    eyPercent?: number,
    verdict?: string
  ): string[] => {
    const advice: string[] = [];

    // Flow rate evaluation
    if (targetFlowRateGs && flowRateGs > targetFlowRateGs * 1.25) {
      advice.push('Flow rate is substantially faster than target (+25%). Suggest grinding finer or increasing dose.');
    } else if (targetFlowRateGs && flowRateGs < targetFlowRateGs * 0.75) {
      advice.push('Flow rate is restricted (-25%). Check for bed stalling or puck channelling; suggest grinding coarser.');
    }

    // Time evaluation
    if (timeSeconds < targetTimeSeconds - 6) {
      advice.push('Brew finished prematurely. If sour or vegetal, extend pre-infusion/bloom or grind finer.');
    } else if (timeSeconds > targetTimeSeconds + 10) {
      advice.push('Brew prolonged significantly. If dry, astringent, or bitter, coarsen grind setting.');
    }

    // Extraction Yield evaluation
    if (eyPercent !== undefined && eyPercent > 0) {
      if (eyPercent < 18.0) {
        advice.push(`Under-extracted (${eyPercent}% EY). Increase water temperature, grind finer, or increase beverage yield ratio.`);
      } else if (eyPercent >= 18.5 && eyPercent <= 22.0) {
        advice.push(`Excellent extraction balance (${eyPercent}% EY) in the specialty sweet spot!`);
      } else if (eyPercent > 22.0) {
        advice.push(`High extraction (${eyPercent}% EY). Perfect for precision baskets (Wafo/Unibasket) and clean burrs; ensure no astringent finish.`);
      }
    }

    // Sensory Verdict cues
    if (verdict === 'under_extracted') {
      advice.push('Sour, grassy, or sharp acidity: Grind 1-2 steps finer, raise water temp by 1-2°C, or extend pre-infusion.');
    } else if (verdict === 'over_extracted') {
      advice.push('Harsh, bitter, dry finish: Grind 1-2 steps coarser, reduce water temp by 1-2°C, or shorten yield ratio.');
    } else if (verdict === 'channeling') {
      if (category === 'espresso' || category === 'manual_lever') {
        advice.push('Channelling detected: Inspect needle WDT technique, ensure level 30lb tamping, or use a 0.2mm billet puck screen.');
      } else {
        advice.push('Channel bypass detected: Use the Orea Negotiator tool to shape flat filter papers against dripper walls or pour with a Melodrip.');
      }
    } else if (verdict === 'stalled') {
      advice.push('Filter bed stalled: Excessive fines migration. Use fast-flow papers (Sibarist FAST), coarsen grind, or sift fines.');
    }

    if (advice.length === 0) {
      advice.push('Extraction metrics align cleanly with baseline targets. Savor the cup!');
    }

    return advice;
  };

  // Export / Import
  const exportDataAsJSON = () => {
    const data = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      userPreferences,
      customVariables,
      beans,
      gearProfiles,
      waterProfiles,
      recipes,
      coffeeDrinks,
      sessions,
      customMethods,
      settings: appSettings.settings,
    };
    return JSON.stringify(data, null, 2);
  };

  const importDataFromJSON = (jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString);
      if (data.userPreferences) setUserPreferences(data.userPreferences);
      if (data.customVariables) setCustomVariables(data.customVariables);
      if (data.beans) setBeans(data.beans);
      if (data.gearProfiles) setGearProfiles(data.gearProfiles);
      if (data.waterProfiles) setWaterProfiles(data.waterProfiles);
      if (data.recipes) setRecipes(data.recipes);
      if (data.coffeeDrinks) setCoffeeDrinks(data.coffeeDrinks);
      if (data.sessions) setSessions(data.sessions);
      if (data.customMethods) setCustomMethods(data.customMethods);
      if (data.settings && typeof data.settings === 'object') appSettings.replaceSettings(data.settings);
      return true;
    } catch (e) {
      console.error('Failed to import JSON data:', e);
      return false;
    }
  };

  const resetToDefaults = () => {
    setUserPreferences(DEFAULT_PREFERENCES);
    setCustomVariables({});
    setBeans(PRESET_BEANS);
    setGearProfiles(PRESET_GEARS);
    setWaterProfiles(PRESET_WATER_PROFILES);
    setRecipes(DEFAULT_RECIPES);
    setCoffeeDrinks(COFFEE_DRINKS_CATALOG);
    setSessions([]);
    setCustomMethods([]);
  };

  return (
    <CoffeeContext.Provider
      value={{
        activeCategory,
        setActiveCategory: handleSetActiveCategory,
        userPreferences,
        setUserPreferences,
        setDefaultRecipeForCategory,
        customVariables,
        addCustomVariable,
        beans,
        gearProfiles,
        waterProfiles,
        recipes,
        coffeeDrinks,
        sessions,
        customMethods,
        addCustomMethod,
        updateCustomMethod,
        deleteCustomMethod,
        selectedRecipeForBrew,
        setSelectedRecipeForBrew,
        addCoffeeDrink,
        updateCoffeeDrink,
        deleteCoffeeDrink,
        duplicateCoffeeDrink,
        addBean,
        updateBean,
        deleteBean,
        addGear,
        updateGear,
        deleteGear,
        addWaterProfile,
        updateWaterProfile,
        deleteWaterProfile,
        addRecipe,
        updateRecipe,
        deleteRecipe,
        recipesUsing,
        duplicateRecipe,
        updateLastUsedTools,
        getLastUsedTools,
        recordSetupChange,
        logBrewSession,
        deleteSession,
        calculateExtractionYield,
        calculateFlowRate,
        getDialInAdvice,
        exportDataAsJSON,
        importDataFromJSON,
        resetToDefaults,
      }}
    >
      {children}
    </CoffeeContext.Provider>
  );
};

export const useCoffee = () => {
  const context = useContext(CoffeeContext);
  if (!context) {
    throw new Error('useCoffee must be used within a CoffeeProvider');
  }
  return context;
};
