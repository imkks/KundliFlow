import { careerOutcomeLimit, type CareerAssessment, type DomainConvergenceReport } from '@astro/tools';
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

export function presentReading(answer: ComposedAnswer, report?: DomainConvergenceReport): AskResult['response'] {
  if (!report?.assessment || answer.responseType !== 'chart_reading') return answer;
  // Never substitute today's assessment for a prior or separately scanned window.
  const assessments = answer.timing.length
    ? answer.timing.map((t) => report.forwardTimeline?.phases.find((p) => p.id === t.windowId)?.assessment)
    : [report.assessment];
  const reasoning = assessments.flatMap((a) => a ? [explain(a, answer.verdict?.confidence)] : []);
  return reasoning.length ? { ...answer, reasoning } : answer;
}
