import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useCoffee } from '../context/CoffeeContext';
import { Bean, CategoryToolSelections, CoffeeCategory, GearProfile } from '../types/coffee';
import { Btn } from '../brew/ui';
import { onBack } from '../platform/native';
import { StepBrew } from './setup/StepBrew';
import { RigDraft, StepGear, defaultDraft, draftFromRig, isPressure, rigFromDraft } from './setup/StepGear';
import { BeanDraft, StepBeans, beanFromDraft, blankBean } from './setup/StepBeans';
import { StepWater } from './setup/StepWater';
import { RigStatus, StepDone } from './setup/StepDone';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type Step = 'brew' | 'gear' | 'beans' | 'water' | 'done';

const STEPS: { id: Exclude<Step, 'done'>; label: string }[] = [
  { id: 'brew', label: 'Brew' },
  { id: 'gear', label: 'Gear' },
  { id: 'beans', label: 'Beans' },
  { id: 'water', label: 'Water' },
];

type PerMethod<T> = Partial<Record<CoffeeCategory, T>>;

/**
 * First-start setup: favourite methods, a rig for each, the beans on the shelf
 * and the water. Settings opens it again via "Customise setup & tools".
 */
export const OnboardingModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    userPreferences,
    setUserPreferences,
    setActiveCategory,
    recipes,
    gearProfiles,
    waterProfiles,
    addGear,
    updateGear,
    addBean,
    updateRecipe,
    updateLastUsedTools,
    getLastUsedTools,
    recordSetupChange,
  } = useCoffee();

  const firstRun = !userPreferences.hasCompletedOnboarding;

  const [step, setStep] = useState<Step>('brew');
  const [favs, setFavs] = useState<CoffeeCategory[]>([]);
  const [rigIdx, setRigIdx] = useState(0);
  const [drafts, setDrafts] = useState<PerMethod<RigDraft>>({});
  const [baselines, setBaselines] = useState<PerMethod<RigDraft>>({});
  const [savedRigIds, setSavedRigIds] = useState<PerMethod<string>>({});
  const [rigStatus, setRigStatus] = useState<PerMethod<RigStatus>>({});
  const [beanDraft, setBeanDraft] = useState<BeanDraft>(blankBean);
  const [added, setAdded] = useState<Bean[]>([]);
  const [waterId, setWaterId] = useState<string | undefined>();
  const [waterApplied, setWaterApplied] = useState(false);

  const bodyRef = useRef<HTMLDivElement>(null);

  // Start fresh each time the wizard opens.
  useEffect(() => {
    if (!isOpen) return;
    const saved = userPreferences.favouriteCategories ?? [];
    setStep('brew');
    setFavs(saved.length ? saved : firstRun ? [] : [userPreferences.primaryCategory]);
    setRigIdx(0);
    setDrafts({});
    setBaselines({});
    setSavedRigIds({});
    setRigStatus({});
    setBeanDraft(blankBean());
    setAdded([]);
    setWaterId(undefined);
    setWaterApplied(false);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each step (and each rig) starts at the top.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step, rigIdx]);

  // ── Rigs ───────────────────────────────────────────────────────────────

  /** The rig this method uses now: one saved here, the main recipe's rig, else the first rig for the method. */
  const existingRig = (c: CoffeeCategory): GearProfile | undefined => {
    const savedId = savedRigIds[c];
    if (savedId) return gearProfiles.find(g => g.id === savedId);
    const recipe = recipes.find(r => r.id === userPreferences.defaultRecipePerCategory[c]);
    const viaRecipe = recipe?.gearId ? gearProfiles.find(g => g.id === recipe.gearId && g.category === c) : undefined;
    return viaRecipe ?? gearProfiles.find(g => g.category === c);
  };

  const prepareDrafts = (list: CoffeeCategory[]) => {
    const d = { ...drafts };
    const b = { ...baselines };
    list.forEach(c => {
      if (d[c]) return;
      const rig = existingRig(c);
      d[c] = rig ? draftFromRig(rig) : defaultDraft(c, getLastUsedTools(c));
      if (rig) b[c] = d[c];
    });
    setDrafts(d);
    setBaselines(b);
  };

  const rigCat = favs[rigIdx] as CoffeeCategory | undefined;
  const rigDraft = rigCat ? drafts[rigCat] : undefined;
  const rigExists = !!rigCat && (!!savedRigIds[rigCat] || !!existingRig(rigCat));
  const rigDirty = !!rigCat && (!baselines[rigCat] || JSON.stringify(rigDraft) !== JSON.stringify(baselines[rigCat]));

  const nextRig = () => {
    if (rigIdx < favs.length - 1) setRigIdx(rigIdx + 1);
    else setStep('beans');
  };

  const saveRig = () => {
    if (!rigCat || !rigDraft) return nextRig();
    if (rigExists && !rigDirty) {
      setRigStatus(s => ({ ...s, [rigCat]: s[rigCat] === 'saved' ? 'saved' : 'kept' }));
      return nextRig();
    }
    const savedId = savedRigIds[rigCat];
    const existing = savedId ? gearProfiles.find(g => g.id === savedId) : existingRig(rigCat);
    const data = rigFromDraft(rigCat, rigDraft, existing);
    const id = savedId ?? existing?.id;
    if (id) updateGear(id, data);
    else {
      const created = addGear(data);
      setSavedRigIds(s => ({ ...s, [rigCat]: created.id }));
    }

    // Keep "last used tools" in step so new recipes for this method start with this rig.
    const tools: Partial<CategoryToolSelections> = {
      machineModel: rigCat === 'filter' ? undefined : data.machineModel,
      dripperModel: data.dripperModel,
      grinderModel: data.grinderModel,
      basketBrand: isPressure(rigCat) ? data.basketType : undefined,
      portafilter: data.portafilter,
      filterPaperType: data.filterPaperType,
    };
    const defined = Object.fromEntries(Object.entries(tools).filter(([, v]) => v !== undefined)) as Partial<CategoryToolSelections>;
    updateLastUsedTools(rigCat, defined);
    recordSetupChange(rigCat, `Set up rig "${data.name}": ${data.dripperModel || data.machineModel} + ${data.grinderModel}`, defined);

    setBaselines(b => ({ ...b, [rigCat]: rigDraft }));
    setRigStatus(s => ({ ...s, [rigCat]: 'saved' }));
    nextRig();
  };

  // ── Steps ──────────────────────────────────────────────────────────────

  const toggleFav = (c: CoffeeCategory) =>
    setFavs(list => (list.includes(c) ? list.filter(x => x !== c) : [...list, c]));

  const brewNext = () => {
    if (!favs.length) return;
    setUserPreferences(prev => ({ ...prev, favouriteCategories: favs, primaryCategory: favs[0] }));
    prepareDrafts(favs);
    setRigIdx(0);
    setStep('gear');
  };

  const saveBeanDraft = () => {
    if (!beanDraft.name.trim()) return;
    const bean = addBean(beanFromDraft(beanDraft));
    setAdded(list => [...list, bean]);
    setBeanDraft(blankBean());
  };

  const enterWater = () => {
    if (!waterId) {
      const first = favs[0] ?? userPreferences.primaryCategory;
      const recipe = recipes.find(r => r.id === userPreferences.defaultRecipePerCategory[first]);
      const guess = getLastUsedTools(first)?.waterProfileId ?? recipe?.waterProfileId;
      if (guess && waterProfiles.some(w => w.id === guess)) setWaterId(guess);
    }
    setStep('water');
  };

  const applyWater = () => {
    if (!waterId) return;
    const targets = favs.length ? favs : [userPreferences.primaryCategory];
    targets.forEach(c => {
      const recipeId = userPreferences.defaultRecipePerCategory[c];
      if (recipeId && recipes.some(r => r.id === recipeId)) updateRecipe(recipeId, { waterProfileId: waterId });
      updateLastUsedTools(c, { waterProfileId: waterId });
    });
    setWaterApplied(true);
  };

  const finish = () => {
    setUserPreferences(prev => ({
      ...prev,
      hasCompletedOnboarding: true,
      ...(favs.length ? { favouriteCategories: favs, primaryCategory: favs[0] } : {}),
    }));
    if (favs.length) setActiveCategory(favs[0]);
    onClose();
  };

  const skipSetup = () => {
    setUserPreferences(prev => ({ ...prev, hasCompletedOnboarding: true }));
    onClose();
  };

  const goBack = () => {
    switch (step) {
      case 'brew':
        onClose();
        break;
      case 'gear':
        if (rigIdx > 0) setRigIdx(rigIdx - 1);
        else setStep('brew');
        break;
      case 'beans':
        if (favs.length) {
          prepareDrafts(favs);
          setRigIdx(favs.length - 1);
          setStep('gear');
        } else setStep('brew');
        break;
      case 'water':
        setStep('beans');
        break;
      case 'done':
        setStep('water');
        break;
    }
  };

  const skip = () => {
    switch (step) {
      case 'brew':
        if (favs.length) brewNext();
        else setStep('beans');
        break;
      case 'gear':
        if (rigCat) setRigStatus(s => ({ ...s, [rigCat]: s[rigCat] === 'saved' ? 'saved' : 'skipped' }));
        nextRig();
        break;
      case 'beans':
        enterWater();
        break;
      case 'water':
        setStep('done');
        break;
      case 'done':
        break;
    }
  };

  const next = () => {
    switch (step) {
      case 'brew':
        brewNext();
        break;
      case 'gear':
        saveRig();
        break;
      case 'beans':
        saveBeanDraft();
        enterWater();
        break;
      case 'water':
        applyWater();
        setStep('done');
        break;
      case 'done':
        finish();
        break;
    }
  };

  // Android back: previous step, close from the first. The ref keeps the latest state.
  const backRef = useRef(goBack);
  backRef.current = goBack;
  useEffect(() => {
    if (!isOpen) return;
    return onBack(() => {
      backRef.current();
      return true;
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const stepNo = STEPS.findIndex(s => s.id === step);
  const primaryLabel =
    step === 'done'
      ? 'Start brewing'
      : step === 'gear' && rigCat
        ? !rigExists
          ? 'Save rig'
          : rigDirty
            ? 'Save changes'
            : 'Looks right'
        : 'Next';
  const primaryDisabled = step === 'brew' && favs.length === 0;

  const doneRigs = favs.map(c => ({
    category: c,
    status: rigStatus[c],
    name: drafts[c]?.name || existingRig(c)?.name,
  }));

  return (
    // Phones (upright or sideways) get the whole screen; tablets get a centred panel.
    <div
      className="fixed inset-0 z-50 flex flex-col [@media(min-width:768px)_and_(min-height:600px)]:items-center [@media(min-width:768px)_and_(min-height:600px)]:justify-center [@media(min-width:768px)_and_(min-height:600px)]:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-title"
    >
      <div className="absolute inset-0 bg-scrim/40" aria-hidden />

      <div
        className="relative flex flex-col bg-paper text-ink w-full h-[100dvh] pl-safe pr-safe [@media(min-width:768px)_and_(min-height:600px)]:h-auto [@media(min-width:768px)_and_(min-height:600px)]:max-h-[min(92dvh,920px)] [@media(min-width:768px)_and_(min-height:600px)]:max-w-[760px] [@media(min-width:768px)_and_(min-height:600px)]:border-2 [@media(min-width:768px)_and_(min-height:600px)]:border-ink [@media(min-width:768px)_and_(min-height:600px)]:pl-0 [@media(min-width:768px)_and_(min-height:600px)]:pr-0"
      >
        {/* Header band */}
        <header className="bg-ink text-paper pt-safe [@media(min-width:768px)_and_(min-height:600px)]:pt-0">
          <div className="flex items-start gap-3 px-5 py-4">
            <div className="min-w-0">
              <h2 id="setup-title" className="text-[22px] sm:text-[26px] font-black tracking-[-0.02em] leading-tight">
                {firstRun ? 'Welcome to CoffeeWorks' : 'Customise setup & tools'}
              </h2>
              <p className="text-[13px] opacity-80 mt-1 leading-snug">
                {firstRun ? 'Four quick steps so Brew opens ready for you.' : 'Your methods, rigs, beans and water.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ml-auto -mr-3 -mt-1 w-12 h-12 shrink-0 flex items-center justify-center"
              aria-label="Close setup"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </header>

        {/* Ruled step indicator */}
        <div className="px-5 pt-3 pb-2.5 border-b border-rule">
          <div className="flex gap-1" aria-hidden>
            {STEPS.map((s, i) => (
              <i key={s.id} className={`block h-1 flex-1 ${step === 'done' || i <= stepNo ? 'bg-ink' : 'bg-rule'}`} />
            ))}
          </div>
          <p className="label-caps mt-2 num" aria-live="polite">
            {step === 'done' ? 'Setup complete' : `Step ${stepNo + 1} of ${STEPS.length} · ${STEPS[stepNo].label}`}
          </p>
        </div>

        {/* Body */}
        <div ref={bodyRef} className="flex-1 min-h-0 overflow-y-auto px-5 py-5">
          {step === 'brew' && <StepBrew favourites={favs} onToggle={toggleFav} onSkipSetup={firstRun ? skipSetup : undefined} />}
          {step === 'gear' && (
            <StepGear
              key={rigCat ?? 'none'}
              category={rigCat}
              index={rigIdx}
              total={favs.length}
              draft={rigDraft}
              hasRig={rigExists}
              onChange={d => rigCat && setDrafts(all => ({ ...all, [rigCat]: d }))}
            />
          )}
          {step === 'beans' && <StepBeans draft={beanDraft} onDraft={setBeanDraft} added={added} onAdd={saveBeanDraft} />}
          {step === 'water' && <StepWater selectedId={waterId} onSelect={setWaterId} />}
          {step === 'done' && (
            <StepDone
              favourites={favs}
              rigs={doneRigs}
              beans={added}
              water={waterApplied ? waterProfiles.find(w => w.id === waterId) : undefined}
            />
          )}
        </div>

        {/* Sticky footer: Back, Skip and the one primary action */}
        <footer className="border-t border-ink pb-safe [@media(min-width:768px)_and_(min-height:600px)]:pb-0">
          <div className="flex items-center gap-2 px-4 sm:px-5 py-3">
            {/* Nothing comes before step 1, so Back rests there (the back gesture closes instead). */}
            <Btn className="!px-4" onClick={goBack} disabled={step === 'brew'}>
              <ChevronLeft className="w-5 h-5 -ml-1" aria-hidden />
              Back
            </Btn>
            {step !== 'done' && (
              <Btn variant="ghost" className="!px-3" onClick={skip}>
                Skip
              </Btn>
            )}
            <Btn
              variant="primary"
              className="flex-1 sm:flex-none sm:ml-auto sm:min-w-[220px] !px-4"
              onClick={next}
              disabled={primaryDisabled}
            >
              {step === 'done' || primaryLabel === 'Looks right' ? (
                <Check className="w-5 h-5" strokeWidth={2.5} aria-hidden />
              ) : null}
              {primaryLabel}
              {primaryLabel === 'Next' && <ChevronRight className="w-5 h-5 -mr-1" aria-hidden />}
            </Btn>
          </div>
        </footer>
      </div>
    </div>
  );
};
