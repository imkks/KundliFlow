/** Career is the first domain with claim-scoped reasoning. Other domains keep their existing policy. */
export const CAREER = {
  id: 'career_vocation',
  scoredHouses: [10, 6, 11],
  contextHouses: [2, 7],
  varga: 'D10',
} as const;

export type Scope = 'natal' | 'current' | 'window';
type Family = 'natal' | 'division' | 'kp' | 'planetPeriod' | 'signPeriod' | 'sudarshana' | 'transit' | 'annual' | 'transition';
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
  findingIds?: string[];
  dependsOn: string[];
  cancelledBy?: string;
}

export type Agreement = 'High' | 'Moderate' | 'Conditional';

export interface CareerAssessment extends CareerEvidence {
  policyVersion: 'career-1';
  legacyGrade: Agreement;
  grade: Agreement;
  activity: 'unavailable' | 'indirect' | 'active' | 'reinforced';
  balance: 'mixed' | 'supportive' | 'limited' | 'neutral';
  withholdTiming: boolean;
  limitation: string;
  periods: { evaluated: number; aligned: number; missing: number };
}

const periodFamilies = new Set<Family>(['planetPeriod', 'signPeriod', 'sudarshana']);
export const careerOutcomeLimit = 'Career activity alone cannot distinguish a promotion, a new assignment or a change of employer.';

export function assessCareer(evidence: CareerEvidence, legacyGrade: Agreement, time: string, weak: boolean): CareerAssessment {
  const { rows, supporting, limiting, active, unstable } = groupSignals(evidence);
  const periods = rows.filter((row) => periodFamilies.has(row.family));
  const available = periods.filter((r) => r.status === 'evaluated');
  const timed = evidence.scope !== 'natal';
  const activeFamilies = active.filter((family) => periodFamilies.has(family));
  const activity = !available.length ? 'unavailable' : activeFamilies.length >= 2 ? 'reinforced'
    : activeFamilies.length ? 'active' : 'indirect';
  const missingTransit = timed && !rows.some((s) => s.family === 'transit' && s.status === 'evaluated');
  const missingNatal = !rows.some((s) => s.family === 'natal' && s.status === 'evaluated');
  const withholdTiming = timed && (time === 'unknown' || missingNatal || !activeFamilies.length || missingTransit);
  const balance = supporting.length && limiting.length ? 'mixed' : supporting.length ? 'supportive'
    : limiting.length ? 'limited' : 'neutral';
  const high = supporting.includes('natal') && supporting.includes('division') &&
    (!timed || supporting.includes('transit')) && time === 'exact' && available.length === periods.length;
  const grade = legacyGrade === 'Conditional' || weak || withholdTiming || unstable || limiting.length || time === 'unknown'
    ? 'Conditional' : high && legacyGrade === 'High' ? 'High' : 'Moderate';
  const counterpoint = rows.find((r) => r.direction === 'limit' && !r.cancelledBy);
  const limitation = time === 'unknown' || missingNatal ? 'The birth chart cannot establish career houses.'
    : missingTransit ? 'Transit data is missing, so this period cannot be narrowed down.'
    : timed && !activeFamilies.length ? 'The periods evaluated do not establish a career window.'
    : unstable ? rows.find((row) => row.status === 'unstable')!.reason
    : counterpoint?.method === 'houseLord' ? 'The position of the career lord leaves room for extra effort without immediate recognition.'
    : counterpoint ? counterpoint.reason
    : weak ? 'The birth chart gives limited support for this theme.'
    : time === 'approx' ? 'Approximate birth time limits precision.' : careerOutcomeLimit;
  return { ...evidence, policyVersion: 'career-1', signals: rows, grade, legacyGrade, activity, balance,
    withholdTiming, limitation, periods: { evaluated: available.length,
      aligned: available.filter((r) => r.direction === 'active').length, missing: periods.length - available.length } };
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
    const findingIds = unique([...(prior?.findingIds ?? []), ...(row.findingIds ?? [])]);
    grouped.set(key, { ...first, dependsOn: inputs, factIds: unique([...(prior?.factIds ?? []), ...row.factIds]),
      ...(findingIds.length ? { findingIds } : {}) });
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
