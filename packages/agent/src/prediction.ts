import type { ForwardTimelinePhase } from '@astro/tools';

// Identify the decision separately from the chart evidence. Never infer employment
// or relationship status from a placement.
export function questionFocus(topic: string, question: string) {
  if (topic === 'relationships') {
    if (/\b(marry|married|marriage|shaadi|shadi|vivah|wedding|engagement|engaged)\b/i.test(question)) {
      return {
        title: 'Marriage and commitment',
        opening: 'Use the highlighted period to discuss whether you’re ready for commitment.',
        limit: 'A relationship period can highlight commitment. It cannot establish a wedding date or another person’s intentions.',
        move: 'If you’re seeing someone, compare your timelines and family expectations. If you’re single, decide which expectations matter most to you.',
        watch: 'Look for concrete plans that both people follow through on.',
        followUp: 'Which relationship patterns should I discuss before making a commitment?',
      };
    }
    return {
      title: 'Relationships',
      opening: 'Use the highlighted period to talk through a shared decision.',
      limit: 'A partnership theme can point to a conversation or a shift in responsibilities. The outcome depends on both people.',
      move: 'Choose one shared decision and give each person time to say what they need.',
      watch: 'Notice whether you can agree on a specific next step.',
      followUp: 'What does my chart suggest about communication in relationships?',
    };
  }
  if (topic === 'money' && /\b(savings?|spending|expenses?|budget)\b/i.test(question)) {
    return {
      title: 'Spending and savings',
      opening: 'Use the highlighted period to review your budget.',
      limit: 'These themes can prompt a review of your habits. They cannot forecast a gain or a loss.',
      move: 'Compare one month of actual spending with what you expected to spend.',
      watch: 'Look for a recurring expense that has changed since your last review.',
      followUp: 'Which money habits should I pay attention to?',
    };
  }
  if (topic !== 'career') return;
  if (/\b(los(?:e|ing) (?:my |a )?job|job loss|laid off|layoffs?|fired|redundancy|job security)\b/i.test(question)) {
    return {
      title: 'Job security',
      opening: 'Staffing decisions depend on information outside your chart.',
      limit: 'A change in workload alone is weak evidence of a layoff.',
      move: 'Ask your manager which projects are funded and what is expected of your role.',
      watch: 'Give more weight to confirmed staffing changes than to workplace rumours.',
      followUp: 'When could I review my responsibilities at work?',
    };
  }
  if (/\b(promot(?:ion|ed)|raise|appraisal)\b/i.test(question)) {
    return {
      title: 'Promotion and recognition',
      opening: 'Use the highlighted period to ask about promotion criteria.',
      limit: 'Extra responsibility alone cannot confirm a promotion or raise.',
      move: 'Bring two examples of your impact to your next review and ask what would qualify you for the next level.',
      watch: 'Look for a defined review date and agreement on promotion criteria.',
      followUp: 'How can I make my work more visible on my current team?',
    };
  }
  if (/\b(switch|change|changing|switching|employer|quit|resign|leave)\b/i.test(question)) {
    return {
      title: 'Changing jobs',
      opening: 'Use the highlighted period to compare roles before deciding whether to switch.',
      limit: 'A larger assignment on your current team can look like a change of employer in this reading.',
      move: 'Compare the day-to-day scope of a new role with what you could take on internally.',
      watch: 'Look for a concrete offer or a confirmed change in responsibilities.',
      followUp: 'How does an internal move compare with changing employers?',
    };
  }
  if (/\b(job|naukri|hired|application|interview|offer|unemployed)\b/i.test(question)) {
    return {
      title: 'Finding work',
      opening: 'Use the highlighted period to apply for roles and follow up on interviews.',
      limit: 'A period of career activity can guide a job search, but it cannot predict an offer date.',
      move: 'Tailor one application to the role and follow up with a relevant contact.',
      watch: 'An interview invitation or a request for work samples gives you a concrete signal.',
      followUp: 'Which skills should I highlight in a job interview?',
    };
  }
}

export function windowTheme(p: ForwardTimelinePhase, topic: string) {
  const houses = p.activatedHouses;
  if (topic === 'money') {
    return houses.includes(2) ? 'Spending and savings' : houses.includes(11) ? 'Changes in income' : 'Household planning';
  }
  return topic === 'relationships'
    ? houses.includes(7) ? 'Shared decisions and commitment' : houses.includes(2) ? 'Family expectations'
      : houses.includes(11) ? 'Introductions and shared plans' : 'Relationship routines'
    : houses.includes(10) ? 'Visibility and responsibilities' : houses.includes(6) ? 'Workload and daily routines'
      : houses.includes(11) ? 'Support from colleagues' : 'Career planning';
}

export function describeWindow(p: ForwardTimelinePhase, topic: string) {
  const emphasis = windowTheme(p, topic);
  const tone = p.savGateBlocked || p.assessment?.balance === 'limited' ? 'Allow extra time for delays.'
    : p.assessment?.balance === 'mixed' || p.phaseTag === 'Consolidation / Caution' ? 'Signals are mixed. Check assumptions first.'
    : p.doubleTransitActive ? 'Jupiter and Saturn both highlight this topic.'
    : 'Use this as a check-in point.';
  return emphasis + ' may need attention. ' + tone;
}
