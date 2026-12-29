import type { ChartWorkspace } from '@astro/facts';
import type { KnowledgeBase } from '@astro/kb';
import type { Finding } from '@astro/rules';
import { capWords, type DomainConvergenceReport, type EngineSession } from '@astro/tools';

/** Choose fired rules about this topic, preserving evidence on both sides of a mixed reading. */
export function selectTopicFindings(
  kb: KnowledgeBase,
  findings: Finding[],
  topicId: string,
  primaryHouses: number[],
  limit: number,
): Finding[] {
  const themes = new Set(kb.getTopic(topicId)?.themes ?? []);
  const isPrimary = (f: Finding) => f.house === primaryHouses[0];
  const candidates = findings
    .filter((f) => themes.has(f.theme) || (f.house !== null && primaryHouses.includes(f.house)))
    .sort((a, b) => Number(isPrimary(b)) - Number(isPrimary(a)) ||
      Number(themes.has(b.theme)) - Number(themes.has(a.theme)) ||
      b.strength - a.strength || a.id.localeCompare(b.id));
  const chosen: Finding[] = [];
  for (const f of [candidates[0], candidates.find((f) => f.polarity === 'supportive'),
    candidates.find((f) => f.polarity === 'challenging'), ...candidates]) {
    if (f && !chosen.some((other) => other.id === f.id || other.rendered === f.rendered)) chosen.push(f);
    if (chosen.length === limit) break;
  }
  return chosen;
}

/** Supply the actual placements behind each interpretation, even when no YAML rule fires. */
export function buildTopicEvidence(
  ws: ChartWorkspace,
  session: EngineSession,
  report: DomainConvergenceReport,
  findings: Finding[],
) {
  const ids = new Set<string>();
  const lines: string[] = [];
  const h = report.primaryHouse;
  const lord = ws.getFact(`lord.house${h}`);
  if (lord && session.natal.lagna) {
    ids.add(lord.id);
    lines.push(`[${lord.id}] D1 H${h} (${lord.args.sign}) lord ${lord.value} occupies H${lord.args.placedHouseLagna} in ${lord.args.placedSign}.`);
    if (report.targetVarga !== 'D1') {
      const chart = session.getVargaChart(report.targetVarga);
      const placement = chart.placements.find((p) => p.planet === lord.value);
      if (placement) {
        const id = `varga.${report.targetVarga.toLowerCase()}.${placement.planet}`;
        ids.add(id);
        const unstable = report.assessment?.signals.some((s) => s.family === 'division' && s.status === 'unstable');
        if (unstable) lines.push(`[${id}] ${report.targetVarga} sign of ${placement.planet} is ${placement.sign}. Skip unstable divisional houses.`);
        else lines.push(`[${id}] ${report.targetVarga} (Lagna ${chart.lagnaSign}) places ${placement.planet} in ${placement.sign} H${placement.house}.`);
      }
    }
  }
  for (const finding of findings) {
    ids.add(finding.id);
    const sources = finding.evidence.filter((id) => ws.getFact(id)).slice(0, 4);
    for (const id of sources) ids.add(id);
    lines.push(`[${finding.id}] ${finding.polarity} (${sources.join(', ')}). ${capWords(finding.rendered, 38)}`);
  }
  return { ids: [...ids], lines };
}
