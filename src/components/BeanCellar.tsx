import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Pencil, Plus, ScanText, Trash2, X } from 'lucide-react';
import { useCoffee } from '../context/CoffeeContext';
import { Bean, RoastLevel, ProcessMethod } from '../types/coffee';
import { SmartDropdownWithOthers } from './SmartDropdownWithOthers';
import { Btn, Caps, Sheet } from '../brew/ui';
import { InfoTip } from '../brew/InfoTip';
import { useLayout } from '../shell/LayoutContext';
import { addPhoto, deletePhoto, photoSrc, PhotoSource } from '../platform/photos';
import { canReadLabel, readLabel } from '../platform/ocr';
import { LabelFields, parseLabel } from '../brew/labelParser';
import { usedNote } from '../brew/names';

const INPUT = 'w-full h-12 border border-rule bg-paper px-3 text-[15px] text-ink focus:border-ink';

const ROAST_OPTIONS: { label: string; value: RoastLevel }[] = [
  { label: 'Light Roast (Filter / Nordic)', value: 'light' },
  { label: 'Medium-Light', value: 'med_light' },
  { label: 'Medium Roast', value: 'medium' },
  { label: 'Medium-Dark', value: 'med_dark' },
  { label: 'Dark Roast', value: 'dark' },
  { label: 'Traditional Nanyang Wok Butter Roast', value: 'nanyang_wok' },
];

const PROCESS_OPTIONS: { label: string; value: ProcessMethod }[] = [
  { label: 'Washed', value: 'washed' },
  { label: 'Natural', value: 'natural' },
  { label: 'Honey / Pulped Natural', value: 'honey' },
  { label: 'Anaerobic Fermentation', value: 'anaerobic_fermentation' },
  { label: 'Carbonic Maceration', value: 'carbonic_maceration' },
  { label: 'Thermal Shock', value: 'thermal_shock' },
  { label: 'Fruit Co-Fermented', value: 'co_fermented' },
  { label: 'Traditional Butter/Sugar Roast', value: 'traditional_butter_sugar_roast' },
];

/** Fields the label reader can suggest, in the order they are shown for review. */
type FoundKey = keyof LabelFields;
const FOUND_FIELDS: { key: FoundKey; label: string }[] = [
  { key: 'name', label: 'Bean name / lot' },
  { key: 'roaster', label: 'Roaster' },
  { key: 'origin', label: 'Origin country' },
  { key: 'region', label: 'Region' },
  { key: 'varietal', label: 'Varietal' },
  { key: 'process', label: 'Processing method' },
  { key: 'roastLevel', label: 'Roast degree' },
  { key: 'roastDate', label: 'Roast date' },
  { key: 'elevationMeters', label: 'Elevation (m)' },
  { key: 'tastingNotes', label: 'Notes on the bag' },
];

interface FoundRow {
  key: FoundKey;
  label: string;
  value: string;
  use: boolean;
}

const Field: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({ label, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="label-caps block mb-1">{label}</span>
    {children}
  </label>
);

const words = (s: string) => s.replace(/_/g, ' ');
const splitNotes = (s: string) => s.split(',').map(t => t.trim()).filter(Boolean);
const today = () => new Date().toISOString().split('T')[0];

const NoteChips: React.FC<{ label: string; notes: string[]; filled?: boolean }> = ({ label, notes, filled }) => (
  <div>
    <Caps className="mb-1">{label}</Caps>
    <ul className="flex flex-wrap gap-1.5" aria-label={label}>
      {notes.map((note, idx) => (
        <li
          key={idx}
          className={`border px-2 py-0.5 text-[12.5px] font-semibold ${filled ? 'bg-ink text-paper border-ink' : 'border-rule'}`}
        >
          {note}
        </li>
      ))}
    </ul>
  </div>
);

/** formOnly: just the add/edit form (used by Easy mode's My coffee); onClose fires when it shuts. */
export const BeanCellar: React.FC<{ formOnly?: { bean: Bean | null; camera?: boolean; onClose: () => void } }> = ({ formOnly }) => {
  const { beans, addBean, updateBean, deleteBean, recipesUsing } = useCoffee();
  const { mode } = useLayout();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [beanToEdit, setBeanToEdit] = useState<Bean | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [roaster, setRoaster] = useState('');
  const [origin, setOrigin] = useState('');
  const [region, setRegion] = useState('');
  const [varietal, setVarietal] = useState('');
  const [elevationMeters, setElevationMeters] = useState<number | undefined>(undefined);
  const [roastLevel, setRoastLevel] = useState<RoastLevel>('light');
  const [processMethod, setProcessMethod] = useState<ProcessMethod>('washed');
  const [userNotesInput, setUserNotesInput] = useState('');
  const [bagNotesInput, setBagNotesInput] = useState('');
  const [aroma, setAroma] = useState('');
  const [roastDate, setRoastDate] = useState(today());
  const [degassingDaysIdeal, setDegassingDaysIdeal] = useState<number>(14);
  const [notes, setNotes] = useState('');

  // Bag photo and label reading
  const [photoPath, setPhotoPathState] = useState<string | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [readMessage, setReadMessage] = useState<string | null>(null);
  const [found, setFound] = useState<{ rows: FoundRow[]; raw: string } | null>(null);
  // The photo the bean had when the form opened, and the one shown now. Kept in
  // a ref so the (stable) close handler can tidy up photos that were never saved.
  const photoRef = useRef<{ original?: string; current?: string }>({});

  const setPhotoPath = (p: string | undefined) => {
    photoRef.current.current = p;
    setPhotoPathState(p);
    setReadMessage(null);
  };

  const closeModal = useCallback(() => {
    const { original, current } = photoRef.current;
    // Cancelled: a newly taken photo is not kept
    if (current && current !== original) deletePhoto(current);
    photoRef.current = {};
    setFound(null);
    setIsModalOpen(false);
  }, []);

  const closeFound = useCallback(() => setFound(null), []);

  const openForm = (bean: Bean | null) => {
    setBeanToEdit(bean);
    setName(bean?.name ?? '');
    setRoaster(bean?.roaster ?? '');
    setOrigin(bean?.origin ?? '');
    setRegion(bean?.region || '');
    setVarietal(bean?.varietal || '');
    setElevationMeters(bean?.elevationMeters);
    setRoastLevel(bean?.roastLevel ?? 'light');
    setProcessMethod(bean?.processMethod ?? 'washed');
    setUserNotesInput((bean?.userNotes ?? []).join(', '));
    // Notes saved before the split stay as notes on the bag
    setBagNotesInput((bean?.tastingNotes ?? []).join(', '));
    setAroma(bean?.aroma ?? '');
    setRoastDate(bean?.roastDate ?? today());
    setDegassingDaysIdeal(bean?.degassingDaysIdeal || 14);
    setNotes(bean?.notes || '');
    photoRef.current = { original: bean?.photoPath, current: bean?.photoPath };
    setPhotoPathState(bean?.photoPath);
    setReadMessage(null);
    setFound(null);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const beanData = {
      name,
      roaster,
      origin,
      region,
      varietal,
      elevationMeters,
      roastLevel,
      processMethod,
      tastingNotes: splitNotes(bagNotesInput),
      userNotes: splitNotes(userNotesInput),
      photoPath,
      aroma,
      roastDate,
      degassingDaysIdeal,
      notes,
    };

    if (beanToEdit) {
      updateBean(beanToEdit.id, beanData);
    } else {
      addBean(beanData);
    }

    // Saved: the replaced photo (if any) is no longer needed
    const { original } = photoRef.current;
    if (original && original !== photoPath) deletePhoto(original);
    photoRef.current = {};
    setFound(null);
    setIsModalOpen(false);
  };

  const takePhoto = async (source: PhotoSource) => {
    setPhotoBusy(true);
    try {
      const path = await addPhoto(source, 'bean');
      if (!path) return;
      const { original, current } = photoRef.current;
      // Replacing an unsaved photo: drop the one we no longer show
      if (current && current !== original) deletePhoto(current);
      setPhotoPath(path);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = () => {
    const { original, current } = photoRef.current;
    if (current && current !== original) deletePhoto(current);
    setPhotoPath(undefined);
  };

  const runLabelReading = async () => {
    if (!photoPath) return;
    setReading(true);
    setReadMessage(null);
    try {
      const ocr = await readLabel(photoPath);
      if (!ocr || !ocr.text.trim()) {
        setReadMessage('No text could be read from this photo. Try again closer to the label, straight on and in good light, or fill the form in yourself.');
        return;
      }
      const fields = parseLabel(ocr);
      const rows: FoundRow[] = [];
      for (const { key, label } of FOUND_FIELDS) {
        const v = fields[key];
        if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
        rows.push({ key, label, value: Array.isArray(v) ? v.join(', ') : String(v), use: true });
      }
      if (!rows.length) {
        setReadMessage('Text was read, but no bean details were recognised in it. The form is unchanged.');
        return;
      }
      setFound({ rows, raw: ocr.text });
    } finally {
      setReading(false);
    }
  };

  const updateRow = (key: FoundKey, patch: Partial<FoundRow>) =>
    setFound(f => (f ? { ...f, rows: f.rows.map(r => (r.key === key ? { ...r, ...patch } : r)) } : f));

  /** Fill the form with the ticked suggestions. Never saves the bean. */
  const applyFound = () => {
    if (!found) return;
    let applied = 0;
    for (const row of found.rows) {
      if (!row.use) continue;
      const v = row.value.trim();
      if (!v) continue;
      applied++;
      switch (row.key) {
        case 'name': setName(v); break;
        case 'roaster': setRoaster(v); break;
        case 'origin': setOrigin(v); break;
        case 'region': setRegion(v); break;
        case 'varietal': setVarietal(v); break;
        case 'process': setProcessMethod(v as ProcessMethod); break;
        case 'roastLevel': setRoastLevel(v as RoastLevel); break;
        case 'roastDate':
          if (/^\d{4}-\d{2}-\d{2}$/.test(v)) setRoastDate(v);
          else applied--;
          break;
        case 'elevationMeters': {
          const n = parseInt(v.replace(/[^\d]/g, ''), 10);
          if (n > 0) setElevationMeters(n);
          else applied--;
          break;
        }
        case 'tastingNotes': {
          // Added to what is already there, without repeats
          setBagNotesInput(prev => {
            const list = splitNotes(prev);
            for (const n of splitNotes(v)) if (!list.some(x => x.toLowerCase() === n.toLowerCase())) list.push(n);
            return list.join(', ');
          });
          break;
        }
      }
    }
    setFound(null);
    setReadMessage(applied ? `Filled ${applied} ${applied === 1 ? 'field' : 'fields'} from the label. Check them, then save.` : null);
  };

  // Helper to calculate days off roast
  const getDaysOffRoast = (dateStr: string) => {
    const diff = Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));
    return isNaN(diff) ? 0 : diff;
  };

  const roastedOn = (dateStr: string) => {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const tickedCount = found?.rows.filter(r => r.use).length ?? 0;

  // Easy mode: open the form straight away, and tell the caller when it closes
  const formWasOpen = useRef(false);
  useEffect(() => {
    if (formOnly) openForm(formOnly.bean);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!formOnly) return;
    if (isModalOpen) formWasOpen.current = true;
    else if (formWasOpen.current) formOnly.onClose();
  }, [isModalOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={formOnly ? '' : 'px-4 sm:px-6 pb-6'}>
      {!formOnly && (<>
      {/* Header band: full-bleed inside the page padding */}
      <header className="-mx-4 sm:-mx-6 mb-4 bg-ink text-paper px-4 sm:px-6 py-4 flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-black tracking-[-0.02em] leading-tight">Beans</h1>
          <p className="text-[13px] opacity-80 mt-0.5">
            {beans.length} {beans.length === 1 ? 'bean' : 'beans'} · roast age, resting and tasting notes
          </p>
        </div>
        <Btn size="md" className="ml-auto !min-h-[48px] !border-paper" onClick={() => openForm(null)}>
          <Plus className="w-5 h-5" strokeWidth={2.5} />
          Add bean
        </Btn>
      </header>

      {beans.length === 0 ? (
        <div className="border-y border-ink py-8 text-center">
          <p className="text-[16px] font-bold">No beans yet</p>
          <p className="text-[13.5px] text-mute mt-1">Add the bag you are brewing with to track its rest and tasting notes.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-10 border-t border-ink">
          {beans.map(bean => {
            const daysOff = getDaysOffRoast(bean.roastDate);
            const ideal = bean.degassingDaysIdeal || 7;
            const isResting = daysOff < ideal;
            const isPeak = daysOff >= ideal && daysOff <= 40;
            const isPastPeak = daysOff > 40;
            const origin = [bean.origin, bean.region].filter(Boolean).join(', ');
            const meta = [origin, words(bean.processMethod), `${words(bean.roastLevel)} roast`, bean.varietal].filter(Boolean).join(' · ');
            const roasted = roastedOn(bean.roastDate);
            const yours = bean.userNotes ?? [];
            const bag = bean.tastingNotes ?? [];
            const thumb = photoSrc(bean.photoPath);

            return (
              <article key={bean.id} className="py-4 border-b border-rule flex flex-col gap-3 min-w-0">
                <div className={`grid ${thumb ? 'grid-cols-[auto_1fr_auto]' : 'grid-cols-[1fr_auto]'} gap-x-4 items-start`}>
                  {thumb && (
                    <img
                      src={thumb}
                      alt={`Bag of ${bean.name}`}
                      className="w-16 h-16 sm:w-20 sm:h-20 object-cover border border-rule bg-tint"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="text-[18px] font-extrabold leading-tight break-words">{bean.name}</h3>
                    <p className="text-[13px] font-semibold mt-0.5 truncate">{bean.roaster || 'Specialty Roaster'}</p>
                    <p className="text-[13px] text-mute leading-snug mt-0.5 first-letter:uppercase">{meta}</p>
                  </div>
                  <div className="text-right">
                    <Caps>Off roast</Caps>
                    <div className="num font-bold text-[40px] leading-none mt-1">
                      {daysOff}
                      <span className="text-[15px] font-semibold text-mute ml-1 tracking-normal" style={{ fontStretch: '100%' }}>d</span>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 mt-1.5 text-[12.5px] font-bold whitespace-nowrap">
                      <i
                        aria-hidden
                        className={`w-2.5 h-2.5 ${isPeak ? 'bg-ok' : isPastPeak ? 'bg-bad' : 'border-[1.5px] border-ink'}`}
                      />
                      {isResting && <span>Resting · {ideal - daysOff} d to go</span>}
                      {isPeak && <span className="text-ok">Peak window</span>}
                      {isPastPeak && <span className="text-bad">Past peak</span>}
                    </div>
                  </div>
                </div>

                {yours.length > 0 && <NoteChips label="Your tasting notes" notes={yours} filled />}
                {bag.length > 0 && <NoteChips label="Notes on the bag" notes={bag} />}

                {(bean.aroma || bean.notes) && (
                  <dl className="grid grid-cols-[72px_1fr] text-[13px] leading-snug border-t border-rule">
                    {bean.aroma && (
                      <>
                        <dt className="label-caps py-1.5 border-b border-rule">Aroma</dt>
                        <dd className="py-1.5 border-b border-rule">{bean.aroma}</dd>
                      </>
                    )}
                    {bean.notes && (
                      <>
                        <dt className="label-caps py-1.5 border-b border-rule">Notes</dt>
                        <dd className="py-1.5 border-b border-rule text-mute">{bean.notes}</dd>
                      </>
                    )}
                  </dl>
                )}

                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] text-mute min-w-0 flex-1">
                    {roasted && <>Roasted {roasted} · </>}rest {ideal} d
                  </span>
                  <button
                    type="button"
                    onClick={() => openForm(bean)}
                    className="w-12 h-12 border border-rule flex items-center justify-center active:bg-tint"
                    aria-label={`Edit ${bean.name}`}
                  >
                    <Pencil className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Remove bean "${bean.name}"?${usedNote(recipesUsing('bean', bean.id).length, 'No bean')}`)) {
                        deleteBean(bean.id);
                        deletePhoto(bean.photoPath);
                      }
                    }}
                    className="w-12 h-12 border border-rule flex items-center justify-center text-bad active:bg-tint"
                    aria-label={`Delete ${bean.name}`}
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </>)}

      {/* Add / Edit sheet */}
      {isModalOpen && (
        <Sheet
          side={mode !== 'simple'}
          title={beanToEdit ? 'Edit bean' : 'Add bean'}
          sub={beanToEdit ? beanToEdit.name : 'Roast date sets the resting clock.'}
          onClose={closeModal}
          footer={
            <>
              <Btn className="flex-1" onClick={closeModal}>Cancel</Btn>
              <Btn variant="primary" type="submit" form="bean-form" className="flex-[1.6]">
                {beanToEdit ? 'Save changes' : 'Add bean'}
              </Btn>
            </>
          }
        >
          <form id="bean-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Bag photo */}
            <section aria-label="Bag photo" className="flex flex-col gap-2.5 pb-4 border-b border-rule">
              <Caps>Bag photo</Caps>
              <div className="flex gap-3 items-start">
                {photoPath ? (
                  <img
                    src={photoSrc(photoPath)}
                    alt="Bag photo"
                    className="w-24 h-24 shrink-0 object-cover border border-ink bg-tint"
                  />
                ) : (
                  <div className="w-24 h-24 shrink-0 border border-dashed border-rule flex items-center justify-center text-mute" aria-hidden>
                    <Camera className="w-7 h-7" strokeWidth={1.5} />
                  </div>
                )}
                <div className="flex flex-col gap-2 flex-1 min-w-0">
                  <div className="grid grid-cols-2 gap-2">
                    <Btn size="md" className="!min-h-[48px] !px-2" disabled={photoBusy || reading} onClick={() => takePhoto('camera')}>
                      <Camera className="w-5 h-5 shrink-0" />
                      Take photo
                    </Btn>
                    <Btn size="md" className="!min-h-[48px] !px-2" disabled={photoBusy || reading} onClick={() => takePhoto('gallery')}>
                      <ImagePlus className="w-5 h-5 shrink-0" />
                      Choose photo
                    </Btn>
                  </div>
                  {photoPath && (
                    <Btn size="md" variant="ghost" className="!min-h-[48px] self-start text-bad" disabled={reading} onClick={removePhoto}>
                      <X className="w-4 h-4" />
                      Remove photo
                    </Btn>
                  )}
                </div>
              </div>

              {photoPath && (canReadLabel ? (
                <Btn className="w-full" disabled={reading || photoBusy} onClick={runLabelReading} aria-busy={reading}>
                  <ScanText className="w-5 h-5" />
                  {reading ? 'Reading the label…' : 'Read the label'}
                </Btn>
              ) : (
                <p className="text-[13px] text-mute">Reading the label works in the phone app.</p>
              ))}

              {readMessage && (
                <p role="status" className="text-[13.5px] leading-snug border-l-2 border-ink pl-3 py-1">
                  {readMessage}
                </p>
              )}

              <p className="text-[12.5px] text-mute flex items-center gap-2">
                <span>The photo and the label reading stay on this phone and work offline.</span>
                <InfoTip title="On this phone, offline">
                  The bag photo is saved in the app's own storage on this phone. Reading the label uses on-device text
                  recognition (Google ML Kit), so the photo is never uploaded, no account is needed and it works without
                  a connection. You check every suggestion before it goes into the form.
                </InfoTip>
              </p>
            </section>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Bean name / lot">
                <input
                  type="text"
                  required
                  placeholder="e.g. Chelchele Washed"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className={INPUT}
                />
              </Field>
              <Field label="Roaster">
                <input
                  type="text"
                  required
                  placeholder="e.g. Manhattan Coffee Roasters"
                  value={roaster}
                  onChange={e => setRoaster(e.target.value)}
                  className={INPUT}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Origin country">
                <input
                  type="text"
                  placeholder="e.g. Ethiopia"
                  value={origin}
                  onChange={e => setOrigin(e.target.value)}
                  className={INPUT}
                />
              </Field>
              <Field label="Region">
                <input
                  type="text"
                  placeholder="e.g. Gedeb, Yirgacheffe"
                  value={region}
                  onChange={e => setRegion(e.target.value)}
                  className={INPUT}
                />
              </Field>
              <Field label="Varietal">
                <input
                  type="text"
                  placeholder="e.g. Heirloom 74112 / Geisha"
                  value={varietal}
                  onChange={e => setVarietal(e.target.value)}
                  className={INPUT}
                />
              </Field>
              <Field label="Elevation (m)">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g. 1950"
                  value={elevationMeters ?? ''}
                  onChange={e => {
                    const n = parseInt(e.target.value, 10);
                    setElevationMeters(Number.isFinite(n) && n > 0 ? n : undefined);
                  }}
                  className={`${INPUT} num`}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SmartDropdownWithOthers
                label="Roast degree"
                value={roastLevel}
                onChange={val => setRoastLevel(val as RoastLevel)}
                options={ROAST_OPTIONS}
                customVariableGroup="roast_levels"
              />

              <SmartDropdownWithOthers
                label="Processing method"
                value={processMethod}
                onChange={val => setProcessMethod(val as ProcessMethod)}
                options={PROCESS_OPTIONS}
                customVariableGroup="process_methods"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Roast date">
                <input
                  type="date"
                  value={roastDate}
                  onChange={e => setRoastDate(e.target.value)}
                  className={INPUT}
                />
              </Field>
              <Field label="Rest days (ideal)">
                <input
                  type="number"
                  inputMode="numeric"
                  value={degassingDaysIdeal}
                  onChange={e => setDegassingDaysIdeal(parseInt(e.target.value) || 14)}
                  className={`${INPUT} num font-bold`}
                />
              </Field>
            </div>

            <Field label="Your tasting notes · separate with commas">
              <input
                type="text"
                placeholder="What you taste, e.g. Peach, Black tea, Honey"
                value={userNotesInput}
                onChange={e => setUserNotesInput(e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field label="Notes on the bag · separate with commas">
              <input
                type="text"
                placeholder="From the roaster, e.g. Jasmine, White Peach, Bergamot"
                value={bagNotesInput}
                onChange={e => setBagNotesInput(e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field label="Aroma">
              <input
                type="text"
                placeholder="e.g. Floral perfume, candied lemon"
                value={aroma}
                onChange={e => setAroma(e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field label="Notes">
              <textarea
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Storage, cupping scores, anything else worth remembering"
                className="w-full border border-rule bg-paper p-3 text-[15px] text-ink focus:border-ink"
              />
            </Field>
          </form>
        </Sheet>
      )}

      {/* Review what the label reader found */}
      {isModalOpen && found && (
        <Sheet
          side={mode !== 'simple'}
          title="Here's what I found"
          sub="Untick anything that's wrong, or change it. Nothing is saved until you save the bean."
          onClose={closeFound}
          footer={
            <>
              <Btn className="flex-1" onClick={closeFound}>Back</Btn>
              <Btn variant="primary" className="flex-[1.6]" disabled={tickedCount === 0} onClick={applyFound}>
                Use selected{tickedCount ? ` (${tickedCount})` : ''}
              </Btn>
            </>
          }
        >
          <div className="flex flex-col">
            <ul className="border-t border-ink">
              {found.rows.map(row => {
                const id = `found-${row.key}`;
                return (
                  <li key={row.key} className={`py-3 border-b border-rule flex flex-col gap-1.5 ${row.use ? '' : 'opacity-60'}`}>
                    <label className="flex items-center gap-3 min-h-[48px] -my-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.use}
                        onChange={e => updateRow(row.key, { use: e.target.checked })}
                        className="w-5 h-5 shrink-0 accent-ink"
                        aria-describedby={id}
                      />
                      <span className="label-caps">{row.label}</span>
                    </label>
                    {row.key === 'process' || row.key === 'roastLevel' ? (
                      <select
                        id={id}
                        aria-label={row.label}
                        value={row.value}
                        onChange={e => updateRow(row.key, { value: e.target.value, use: true })}
                        className={INPUT}
                      >
                        {(row.key === 'process' ? PROCESS_OPTIONS : ROAST_OPTIONS).map(o => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={id}
                        aria-label={row.label}
                        type={row.key === 'roastDate' ? 'date' : row.key === 'elevationMeters' ? 'number' : 'text'}
                        inputMode={row.key === 'elevationMeters' ? 'numeric' : undefined}
                        value={row.value}
                        onChange={e => updateRow(row.key, { value: e.target.value, use: true })}
                        className={`${INPUT} ${row.key === 'elevationMeters' ? 'num' : ''}`}
                      />
                    )}
                    {row.key === 'tastingNotes' && (
                      <span className="text-[12.5px] text-mute">Added to the notes on the bag. Separate with commas.</span>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="mt-3 text-[13.5px]">
              <InfoTip title="What the camera read" label="What the camera read">
                <div className="max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words text-[13px] leading-snug">
                  {found.raw.trim()}
                </div>
              </InfoTip>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
};
