import { describe, expect, it } from 'vitest';
import { assessCareer, careerEvidence, groupSignals, signal, transitSignal } from '../src/career-assessment.js';

const date = '2027-04-01';
const natal = signal('lord', 'natal', 'D1', 'Lord', ['lord.house10'], 'support');
const period = signal('vim', 'planetPeriod', 'D1', 'Direct activation', ['vim.a'], 'active');
const transit = transitSignal(true, true, true, false, ['sky']);

describe('Career evidence', () => {
  it('caps confidence on unstable or conflicting inputs and withholds unsupported timing', () => {
    const division = signal('division', 'division', 'D10', 'D10 support', ['varga.d10.saturn'], 'support');
    const decide = (rows: typeof natal[], time = 'exact') =>
      assessCareer(careerEvidence(date, 'window', rows, 'timeline.career_vocation.a'), 'High', time, false);
    const complete = [natal, division, period, transit];
    expect(decide(complete).grade).toBe('High');
    expect(decide(complete, 'approx').grade).toBe('Moderate');
    expect(decide(complete, 'unknown').withholdTiming).toBe(true);
    expect(decide([natal, period, division]).withholdTiming).toBe(true);
    expect(decide([natal, division, transit]).withholdTiming).toBe(true);
    const unstable = signal('division', 'division', 'D10', 'Borderline ascendant', [], 'unstable');
    expect(decide([natal, unstable, period, transit]).grade).toBe('Conditional');
    const blocked = transitSignal(true, true, true, true, ['sky']);
    expect(decide([natal, division, period, blocked])).toMatchObject({ grade: 'Conditional', balance: 'mixed' });
  });
  it('keeps the same votes after reordering or repeating an underlying placement', () => {
    const copy = { ...natal, factIds: ['finding.lord.10.in.10'] };
    const extra = { ...period, method: 'yogini', dependsOn: ['yog.a'] };
    const rows = [natal, period, transit, copy, extra];
    const result = groupSignals(careerEvidence(date, 'current', rows));
    expect(result).toEqual(groupSignals(careerEvidence(date, 'current', [...rows].reverse().concat(natal))));
    expect(result.rows.find((r) => r.family === 'natal')?.factIds).toEqual(['finding.lord.10.in.10', 'lord.house10']);
    expect(result.active).toEqual(['planetPeriod']);
  });

  it('removes only a cancelled limitation and retains conflicting evidence', () => {
    const cancelled = { ...signal('dignity', 'natal', 'D1', 'Debilitation', ['dignity.saturn'], 'limit'),
      cancelledBy: 'yoga.neecha_bhanga' };
    const strain = signal('division', 'division', 'D10', 'Divisional strain', ['varga.d10.saturn'], 'limit');
    const groups = groupSignals(careerEvidence(date, 'natal', [cancelled, strain, natal]));
    expect(groups.limiting).toEqual(['division']);
    expect(groups.supporting).toEqual(['natal']);
    expect(groups.rows).toContainEqual(cancelled);
  });
});
