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
