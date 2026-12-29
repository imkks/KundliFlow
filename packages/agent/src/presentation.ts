import { careerOutcomeLimit, type CareerAssessment, type DomainConvergenceReport } from '@astro/tools';
import type { PublishedReference } from '@astro/kb';
import type { AskResult, ComposedAnswer, ReadingExplanation } from './types.js';

function explain(a: CareerAssessment, confidence?: CareerAssessment['grade']): ReadingExplanation {
  const { scope, asOf, windowId, policyVersion, periods, activity, balance, limitation, signals } = a;
  const observation = signals.find((s) => s.method === 'houseLord')!.reason;
  const grade = confidence === 'Conditional' || a.grade === 'Conditional' ? 'Conditional'
    : confidence === 'Moderate' ? 'Moderate' : a.grade;
  return {
    scope, asOf, windowId, policyVersion, periods, activity, balance, grade, limitation, observation,
    support: signals.find((s) => s.status === 'evaluated' && s.direction === 'support' &&
      s.reason !== observation && !s.cancelledBy)?.reason
      ?? signals.find((s) => s.direction === 'active')?.reason,
    cancellation: signals.find((s) => s.cancelledBy)?.reason,
    alternative: careerOutcomeLimit,
  };
}

export function presentReading(
  answer: ComposedAnswer, report: DomainConvergenceReport | undefined, available: PublishedReference[],
): AskResult['response'] {
  const result: AskResult['response'] = { ...answer };
  // A citation explains only the exact fired finding. Include any displayed counterpoint
  // to the same finding even if the draft selected only the supporting passage.
  const targets = new Set(answer.because.flatMap((b) => b.evidenceIds.filter((id) => id.startsWith('finding.'))));
  const references = available.filter((r) => answer.responseType === 'conceptual'
    ? answer.referenceIds?.includes(r.id) : targets.has(r.target));
  if (references.length) {
    result.references = references;
    result.because = answer.because.map((b) => {
      const ids = references.filter((r) => b.evidenceIds.includes(r.target)).map((r) => r.id);
      return ids.length ? { ...b, referenceIds: ids } : b;
    });
  }
  if (!report?.assessment || answer.responseType !== 'chart_reading') return result;
  // Never substitute today's assessment for a prior or separately scanned window.
  const assessments = answer.timing.length
    ? answer.timing.map((t) => report.forwardTimeline?.phases.find((p) => p.id === t.windowId)?.assessment)
    : [report.assessment];
  const reasoning = assessments.flatMap((a) => a ? [explain(a, answer.verdict?.confidence)] : []);
  if (reasoning.length) result.reasoning = reasoning;
  return result;
}
