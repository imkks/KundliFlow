/** Career is the first domain with claim-scoped reasoning. Other domains keep their existing policy. */
export const CAREER = {
  id: 'career_vocation',
  scoredHouses: [10, 6, 11],
  contextHouses: [2, 7],
  varga: 'D10',
} as const;

export type Scope = 'natal' | 'current' | 'window';
type Family = 'natal' | 'division' | 'kp' | 'planetPeriod' | 'signPeriod' | 'sudarshana' | 'transit' | 'annual';
type Direction = 'support' | 'limit' | 'neutral' | 'active';
type Status = 'evaluated' | 'unavailable' | 'unstable' | 'inapplicable';
export interface CareerSignal {
  method: string;
  family: Family;
  perspective: string;
  status: Status;
  direction?: Direction;
  reason: string;
  factIds: string[];
  dependsOn: string[];
  cancelledBy?: string;
}

export interface GroupedEvidence {
  rows: CareerSignal[];
  supporting: Family[];
  limiting: Family[];
  active: Family[];
  unstable: boolean;
}

const unique = (ids: string[]) => [...new Set(ids)].sort();

/** Scope is set by the enclosing claim. Merge repeated derivations and preserve opposing views. */
export function groupSignals(evidence: CareerEvidence): GroupedEvidence {
  const grouped = new Map<string, CareerSignal>();
  for (const row of evidence.signals) {
    const inputs = unique(row.dependsOn);
    const key = JSON.stringify([row.family, row.perspective, row.status, row.direction,
      inputs.length ? inputs : row.method, row.cancelledBy]);
    const prior = grouped.get(key);
    const first = prior && (prior.method + prior.reason) < (row.method + row.reason) ? prior : row;
    grouped.set(key, { ...first, dependsOn: inputs, factIds: unique([...(prior?.factIds ?? []), ...row.factIds]) });
  }
  const rows = [...grouped.keys()].sort().map((key) => grouped.get(key)!);
  const families = (direction: Direction) => [...new Set(rows
    .filter((r) => r.status === 'evaluated' && !r.cancelledBy && r.direction === direction)
    .map((r) => r.family))].sort();
  return { rows, supporting: families('support'), limiting: families('limit'), active: families('active'),
    unstable: rows.some((r) => r.status === 'unstable') };
}

export function signal(
  method: string, family: Family, perspective: string, reason: string, factIds: string[],
  result: Direction | Exclude<Status, 'evaluated'>, dependsOn = factIds,
): CareerSignal {
  const row = { method, family, perspective, reason, factIds, dependsOn };
  return result === 'unavailable' || result === 'unstable' || result === 'inapplicable'
    ? { ...row, status: result }
    : { ...row, status: 'evaluated', direction: result };
}

export interface CareerEvidence {
  skillId: typeof CAREER.id;
  claimId: 'career.activity';
  scope: Scope;
  windowId?: string;
  asOf: string;
  signals: CareerSignal[];
}

export function careerEvidence(asOf: string, scope: Scope, signals: CareerSignal[], windowId?: string): CareerEvidence {
  return { skillId: CAREER.id, claimId: 'career.activity', scope, asOf, signals, windowId };
}

export function transitSignal(available: boolean, jupiter: boolean, saturn: boolean, blocked: boolean, ids: string[]) {
  const contact = jupiter && saturn ? 'Jupiter and Saturn both connect to career houses'
    : jupiter || saturn ? (jupiter ? 'Jupiter' : 'Saturn') + ' alone connects to a career house'
    : 'Neither slow transit connects to a career house';
  return signal('doubleTransit', 'transit', 'D1', !available ? 'Transit data is unavailable.'
    : contact + (blocked ? ', with low sign strength.' : '.'), available ? ids : [],
    !available ? 'unavailable' : blocked && (jupiter || saturn) ? 'limit' :
      jupiter && saturn ? 'support' : jupiter || saturn ? 'active' : 'neutral');
}
