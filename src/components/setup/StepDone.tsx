import React from 'react';
import { Bean, CoffeeCategory, WaterProfile } from '../../types/coffee';
import { MODES } from '../../brew/modes';
import { METHOD_INFO, StepHead } from './shared';

export type RigStatus = 'saved' | 'kept' | 'skipped';

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <>
    <dt className="label-caps py-3 pr-3 border-b border-rule">{label}</dt>
    <dd className="py-3 border-b border-rule text-[15px] min-w-0">{children}</dd>
  </>
);

/** Done: what was set up, before Start brewing. */
export const StepDone: React.FC<{
  favourites: CoffeeCategory[];
  rigs: { category: CoffeeCategory; name?: string; status?: RigStatus }[];
  beans: Bean[];
  water?: WaterProfile;
}> = ({ favourites, rigs, beans, water }) => (
  <>
    <StepHead title="You are set up.">
      {favourites.length
        ? `Brew opens on ${METHOD_INFO[favourites[0]].name.toLowerCase()}, with its main recipe ready.`
        : 'Pick a method on Brew to get going.'}{' '}
      Change any of this later in Settings, Gear and Beans.
    </StepHead>

    <dl className="grid grid-cols-[112px_1fr] sm:grid-cols-[150px_1fr] border-t border-ink">
      <Row label="Favourites">
        {favourites.length === 0 ? (
          <span className="text-mute">None picked</span>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {favourites.map((c, i) => (
              <li key={c} className="flex items-center gap-2.5 font-bold">
                <i aria-hidden className={`w-3.5 h-3.5 shrink-0 ${MODES[c].bg}`} />
                <span className="num text-mute w-4">{i + 1}</span>
                {METHOD_INFO[c].name}
              </li>
            ))}
          </ol>
        )}
      </Row>

      <Row label="Rigs">
        {rigs.length === 0 ? (
          <span className="text-mute">None set up</span>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {rigs.map(r => (
              <li key={r.category} className="leading-snug">
                <b>{MODES[r.category].label}</b>
                <span className="text-mute">
                  {' · '}
                  {r.status === 'saved' ? `${r.name} saved` : r.status === 'kept' ? `${r.name} kept` : 'not set up'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Row>

      <Row label="Beans">
        {beans.length === 0 ? (
          <span className="text-mute">None added</span>
        ) : (
          <>
            <b className="num">{beans.length}</b> added
            <span className="block text-[13px] text-mute truncate">{beans.map(b => b.name).join(', ')}</span>
          </>
        )}
      </Row>

      <Row label="Water">{water ? <b>{water.name}</b> : <span className="text-mute">Not changed</span>}</Row>
    </dl>
  </>
);
