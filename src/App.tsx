import React, { useCallback, useEffect, useState } from 'react';
import { CoffeeProvider, useCoffee } from './context/CoffeeContext';
import { SettingsProvider, useSettings } from './settings/SettingsContext';
import { EasyApp } from './easy/EasyApp';
import { LayoutProvider } from './shell/LayoutContext';
import { AppShell, Tab } from './shell/AppShell';
import { BrewStation, BrewState } from './brew/BrewStation';
import { RecipeVault } from './components/RecipeVault';
import { DrinkLab } from './components/DrinkLab';
import { KopiCalculator } from './components/KopiCalculator';
import { BeanCellar } from './components/BeanCellar';
import { GearLocker } from './components/GearLocker';
import { WaterLab } from './components/WaterLab';
import { DialInHistory } from './components/DialInHistory';
import { OnboardingModal } from './components/OnboardingModal';
import { SettingsPage } from './components/SettingsPage';
import { Recipe, CoffeeCategory } from './types/coffee';
import { onBack } from './platform/native';
import { Btn, Sheet } from './brew/ui';

const MainContent: React.FC = () => {
  const [tab, setTab] = useState<Tab>('brew');
  const [brewState, setBrewState] = useState<BrewState>('ready');
  const [gearFocus, setGearFocus] = useState<CoffeeCategory | undefined>(undefined);
  const [settingsFocus, setSettingsFocus] = useState<string | undefined>(undefined);
  const { setSelectedRecipeForBrew, selectedRecipeForBrew, userPreferences, recipes } = useCoffee();
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(!userPreferences.hasCompletedOnboarding);

  const go = useCallback((t: Tab) => {
    setTab(t);
    setGearFocus(undefined);
    setSettingsFocus(undefined);
    document.querySelector('main')?.scrollTo({ top: 0 });
  }, []);

  // Android back: from any other section, go back to Brew before leaving the app.
  useEffect(() => onBack(() => {
    if (tab !== 'brew') { go('brew'); return true; }
    return false;
  }), [tab, go]);

  const handleLaunchBrew = (recipe: Recipe) => {
    setSelectedRecipeForBrew(recipe);
    go('brew');
  };

  const handleLaunchBrewFromDrink = (category: CoffeeCategory, dose: number, yieldGrams: number, title: string) => {
    const match = recipes.find((r) => r.category === category) || recipes[0];
    if (match) {
      setSelectedRecipeForBrew({ ...match, title: `${title} Base (${yieldGrams}g yield)`, doseGrams: dose, yieldGrams, isAdHoc: true });
    }
    go('brew');
  };

  const [pendingSwitch, setPendingSwitch] = useState<Recipe | null>(null);
  const switchTo = (r: Recipe | undefined) => {
    go('brew');
    if (!r || r.id === selectedRecipeForBrew?.id) return;
    // A brew in progress is never dropped silently: ask first
    if (brewState !== 'ready') setPendingSwitch(r);
    else setSelectedRecipeForBrew(r);
  };
  const handleDriver = (c: CoffeeCategory) => {
    const id = userPreferences.defaultRecipePerCategory[c];
    switchTo(recipes.find((x) => x.id === id) || recipes.find((x) => x.category === c));
  };
  /** One of the user's own methods: its parent's main recipe if it uses this method, else its first recipe. */
  const handleMethod = (methodId: string) => {
    const own = recipes.filter((x) => x.methodId === methodId);
    if (own.some((x) => x.id === selectedRecipeForBrew?.id)) { go('brew'); return; }
    const main = own.find((x) => x.id === userPreferences.defaultRecipePerCategory[x.category]);
    switchTo(main || own[0]);
  };
  const customiseBar = useCallback(() => { go('settings'); setSettingsFocus('bottom-bar'); }, [go]);

  const onState = useCallback((s: BrewState) => setBrewState(s), []);
  const { settings } = useSettings();

  /** Open Gear scrolled to one method's tools. */
  const openGear = useCallback((c: CoffeeCategory) => {
    go('gear');
    setGearFocus(c);
  }, [go]);

  if (settings.mode === 'easy') {
    return (
      <>
        <EasyApp onOpenSetup={() => setIsOnboardingOpen(true)} />
        <OnboardingModal isOpen={isOnboardingOpen} onClose={() => setIsOnboardingOpen(false)} />
      </>
    );
  }

  return (
    <AppShell tab={tab} onTab={go} onDriver={handleDriver} onMethod={handleMethod} brewState={brewState}
      tipReady={userPreferences.hasCompletedOnboarding && !isOnboardingOpen} onCustomiseBar={customiseBar}>
      <BrewStation visible={tab === 'brew'} onState={onState} onGoTo={go} onOpenGear={openGear} />
      {tab !== 'brew' && (
        <div className="pb-safe">
          {tab === 'recipes' && <RecipeVault onLaunchBrew={handleLaunchBrew} onOpenSetup={() => setIsOnboardingOpen(true)} onOpenGear={openGear} onOpenBeans={() => go('beans')} />}
          {tab === 'drinks' && <DrinkLab onLaunchBrew={handleLaunchBrewFromDrink} />}
          {tab === 'kopi' && <KopiCalculator />}
          {tab === 'beans' && <BeanCellar />}
          {tab === 'gear' && <GearLocker key={gearFocus ?? 'all'} focusCategory={gearFocus} />}
          {tab === 'water' && <WaterLab />}
          {tab === 'history' && <DialInHistory />}
          {tab === 'settings' && <SettingsPage key={settingsFocus ?? 'top'} focus={settingsFocus} onOpenSetup={() => setIsOnboardingOpen(true)} />}
        </div>
      )}
      <OnboardingModal isOpen={isOnboardingOpen} onClose={() => setIsOnboardingOpen(false)} />
      {pendingSwitch && (
        <Sheet title="A brew is in progress" sub={`${selectedRecipeForBrew?.title ?? ''}${brewState === 'tasting' ? ' · waiting to be tasted' : ''}`} onClose={() => setPendingSwitch(null)}
          footer={<><Btn className="flex-1" onClick={() => setPendingSwitch(null)}>Keep brewing</Btn><Btn variant="primary" className="flex-1" onClick={() => { setSelectedRecipeForBrew(pendingSwitch); setPendingSwitch(null); }}>Switch</Btn></>}>
          <p className="text-[14.5px] leading-snug">Switch to <b>{pendingSwitch.title}</b>? The current brew ends without saving.</p>
        </Sheet>
      )}
    </AppShell>
  );
};

export function App() {
  return (
    <SettingsProvider>
      <CoffeeProvider>
        <LayoutProvider>
          <MainContent />
        </LayoutProvider>
      </CoffeeProvider>
    </SettingsProvider>
  );
}

export default App;
