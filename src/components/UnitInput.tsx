import React, { useEffect, useState } from 'react';

/**
 * A number field shown in the user's unit (oz, fl oz, °F…) while the value is
 * stored in grams / °C. Keeps what is being typed until the field loses focus.
 */
export const UnitInput: React.FC<{
  id?: string;
  value: number;
  show: (n: number) => string;
  parse: (s: string) => number | null;
  onValue: (n: number) => void;
  className?: string;
}> = ({ id, value, show, parse, onValue, className }) => {
  const shown = show(value);
  const [txt, setTxt] = useState(shown);
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setTxt(shown); }, [shown, focus]);
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      value={txt}
      onFocus={() => setFocus(true)}
      onBlur={() => { setFocus(false); setTxt(show(value)); }}
      onChange={(e) => { setTxt(e.target.value); const n = parse(e.target.value); if (n !== null) onValue(n); }}
      className={className}
    />
  );
};
