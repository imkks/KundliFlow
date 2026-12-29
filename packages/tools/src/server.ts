import {
  HOUSE_DEFAULT_THEMES,
  PLANET_IDS,
  SIGN_IDS,
  SIGN_LORDS,
  type ChartWorkspace,
  type HouseNumber,
  type PlanetId,
} from '@astro/facts';
import {
  evaluateKpDomainPromise,
  houseFromSign,
  runCalibrationAnalysis,
  VARGA_TYPES,
  type KpDomain,
  type SubjectiveLog,
  type VargaType,
} from '@astro/engine';
import type { KbSearchFilters, KnowledgeBase, PublishedReference, TopicMap } from '@astro/kb';
import type { EngineSession } from './engine-session.js';
import {
  analyzeDashaAngularRelation,
  assessVargaCuspSensitivity,
  computeArgalaForSign,
  computeRuleSafeRemedies,
  detectParivartanaExchanges,
  detectYogadas,
  getBadhakaInfo,
  getFunctionalRolesForLagna,
  getGrahaDrishtiHouses,
} from './jyotish-diagnostics.js';
import { computeTajakaEntryAnalysis, computeTajakaExtended } from './tajaka-analysis.js';
import { computeAdvancedTajakaAudit } from './tajaka-advanced.js';
import { computeVargaArudhaReport } from './arudha-extended.js';
import {
  computeDomainConvergenceMatrix,
  evaluateLifeEventsCalibration,
  type DomainConvergenceReport,
  type TimelineHorizon,
} from './convergence-engine.js';
import {
  computeDivisionalAshtakvarga,
  computeDivisionalTransits,
  computeLattaKicks,
  computeShodhyaPindaTriggers,
  evaluateSignThirdTiming,
} from './transit-av-analysis.js';
import {
  computeExtendedAvasthas,
  detectExtendedClassicalYogas,
  evaluateRathTripodAndDrekkana,
  gradeDetectedYogas,
} from './yoga-avastha-analysis.js';
import {
  computeDrigdasa,
  computeLongevityAndShoola,
  computeNarayanaDasa,
  computeSudasa,
} from './rasi-dashas-and-longevity.js';
import {
  computeAshtottariDasa,
  computeKalachakraDasa,
} from './kalachakra-ashtottari.js';
import {
  computeFamilyMemberVargas,
  computeSbcAndMurthis,
} from './sbc-and-family.js';
import {
  analyzeEducationStream,
  analyzeKnRaoDashaQuirks,
  analyzePoliticalCareer,
  diagnoseAstroPsychology,
  evaluateDoubleTransit,
  runKnRaoChecklists,
} from './kn-rao-analysis.js';
import {
  capWords,
  estimateTokens,
  type LedgerEntry,
  type TimingWindow,
  type ToolItem,
  type ToolResult,
  type ToolServerOptions,
} from './types.js';
import { listVfsPath, readVfsPath } from './vfs.js';

export interface FindFilters {
  theme?: string;
  planet?: string;
  house?: number;
  polarity?: string;
  min_strength?: number;
}

export class ToolServer {
  private stepsLeft: number;
  private tokensLeft: number;
  private ledger: LedgerEntry[] = [];
  private activeTopic: TopicMap | null = null;
  private visitedPaths = new Set<string>();
  private scannedWindows: TimingWindow[] = [];
  private observedIds = new Set<string>();
  private observedTexts: string[] = [];
  private readonly observedReferences = new Map<string, PublishedReference>();
  private readonly knowledgeIds = new Set<string>();
  private convergenceReports: DomainConvergenceReport[] = [];
  private finished = false;

  constructor(
    private readonly ws: ChartWorkspace,
    private readonly kb: KnowledgeBase,
    private readonly options: ToolServerOptions = {},
    private readonly engineSession?: EngineSession,
  ) {
    this.stepsLeft = options.maxSteps ?? 12;
    this.tokensLeft = options.maxTokens ?? 9000;
  }

  seedObservedEvidence(ids: string[], texts: string[] = []) {
    for (const id of ids) this.observedIds.add(id);
    for (const t of texts) this.observedTexts.push(t);
  }

  seedScannedWindows(windows: TimingWindow[]) {
    const existingIds = new Set(this.scannedWindows.map((w) => w.id));
    for (const w of windows) {
      if (!existingIds.has(w.id)) {
        this.scannedWindows.push(w);
        existingIds.add(w.id);
      }
      this.observedIds.add(w.id);
      this.observedTexts.push(`${w.id} ${w.lord} ${w.startUtc.slice(0, 10)} ${w.endUtc.slice(0, 10)} ${w.reason}`);
    }
  }

  // A model can only cite windows on the page the tool actually returned.
  private returnWindows(items: ToolItem[], windows: TimingWindow[], limit: number): ToolResult {
    const page = this.paginate(items, limit);
    const visible = new Set(page.items.map((item) => item.id));
    this.seedScannedWindows(windows.filter((w) => visible.has(w.id)));
    return page;
  }

  getConvergenceReports(): DomainConvergenceReport[] {
    return [...this.convergenceReports];
  }

  /** Only exact visible targets are eligible. Keep book prose out of the chart verifier. */
  referenceContext(knowledge: string[] = [], findings: string[] = []): string {
    for (const id of knowledge) this.knowledgeIds.add(id);
    const targets = [...findings.filter((id) => id.startsWith('finding.') && this.observedIds.has(id)), ...knowledge];
    const room = 3 - this.observedReferences.size;
    if (!room || !targets.length) return '';
    const refs = this.kb.referencesFor(targets)
      .filter((ref) => !this.observedReferences.has(ref.id))
      .sort((a, b) => Number(b.target.startsWith('finding.')) - Number(a.target.startsWith('finding.'))
        || Number(a.relationship === 'supports') - Number(b.relationship === 'supports')
        || targets.indexOf(a.target) - targets.indexOf(b.target))
      .slice(0, room);
    return refs.map((ref) => {
      this.observedReferences.set(ref.id, ref);
      return `[${ref.id}] ${ref.relationship} [${ref.target}] ${ref.paraphrase} Applies when ${ref.conditions}. ${ref.exceptions.join(' ')}`;
    }).join('\n');
  }

  getObservedEvidence() {
    return {
      ids: new Set(this.observedIds),
      knowledgeIds: new Set(this.knowledgeIds),
      references: [...this.observedReferences.values()],
      corpus: this.observedTexts.join(' ').toLowerCase(),
    };
  }

  private recordObserved(items: ToolItem[]) {
    for (const it of items) {
      this.observedIds.add(it.id);
      this.observedTexts.push(it.text);
      if (it.evidence) {
        for (const eid of it.evidence) this.observedIds.add(eid);
      }
    }
  }

  getBudget(): { stepsLeft: number; tokensLeft: number } {
    return { stepsLeft: this.stepsLeft, tokensLeft: this.tokensLeft };
  }

  private consumeBudget(items: ToolItem[], knowledge = false): ToolResult['budget'] {
    if (!knowledge) this.recordObserved(items);
    this.stepsLeft = Math.max(0, this.stepsLeft - 1);
    const spent = items.reduce((sum, it) => sum + it.tokens, 0);
    this.tokensLeft = Math.max(0, this.tokensLeft - spent);
    return { stepsLeft: this.stepsLeft, tokensLeft: this.tokensLeft };
  }

  private paginate(allItems: ToolItem[], limit: number = 8, cursor?: string, knowledge = false): ToolResult {
    if (this.stepsLeft <= 0 || this.tokensLeft <= 0) {
      return {
        items: [],
        budget: { stepsLeft: this.stepsLeft, tokensLeft: this.tokensLeft },
      };
    }

    const cappedLimit = Math.min(40, Math.max(1, limit));
    const offset = cursor ? Math.max(0, Number(cursor) || 0) : 0;
    const slice = allItems.slice(offset, offset + cappedLimit);
    const remaining = Math.max(0, allItems.length - (offset + slice.length));
    const budget = this.consumeBudget(slice, knowledge);
    const targets = slice.map((item) => item.id);
    const context = knowledge ? this.referenceContext(targets) : this.referenceContext([], targets);
    if (context && slice.length) {
      const last = slice[slice.length - 1]!;
      const suffix = '\nApproved reference links\n' + context;
      const tokens = estimateTokens(suffix);
      slice[slice.length - 1] = { ...last, text: last.text + suffix, tokens: last.tokens + tokens };
      this.tokensLeft = budget.tokensLeft = Math.max(0, this.tokensLeft - tokens);
    }

    return {
      items: slice,
      ...(remaining > 0 ? { more: { cursor: String(offset + slice.length), remaining } } : {}),
      budget,
    };
  }

  ls(path: string): ToolResult {
    const items = listVfsPath(path, this.ws, this.kb);
    return this.paginate(items, 20);
  }

  read(path: string, depth: number = 2, limit: number = 8, cursor?: string): ToolResult {
    const cleanPath = path.split('?')[0]!;
    this.visitedPaths.add(cleanPath);
    this.visitedPaths.add(path);
    const items = readVfsPath(path, this.ws, this.kb, depth);
    return this.paginate(items, limit, cursor);
  }

  find(text: string, scope: 'findings' | 'facts' | 'all' = 'all', filters: FindFilters = {}): ToolResult {
    const results: ToolItem[] = [];
    const q = text.trim().toLowerCase();

    if (scope === 'findings' || scope === 'all') {
      const clauses: string[] = ['1=1'];
      const params: any[] = [];
      if (filters.theme) {
        clauses.push('theme = ?');
        params.push(filters.theme);
      }
      if (filters.polarity) {
        clauses.push('polarity = ?');
        params.push(filters.polarity);
      }
      if (filters.min_strength !== undefined) {
        clauses.push('strength >= ?');
        params.push(filters.min_strength);
      }
      if (filters.house !== undefined) {
        clauses.push('subject = ?');
        params.push(`house${filters.house}`);
      }
      if (filters.planet) {
        clauses.push('(evidence_json LIKE ? OR subject = ?)');
        params.push(`%${filters.planet}%`, filters.planet);
      }
      const rows = this.ws.db
        .prepare(`SELECT * FROM finding WHERE ${clauses.join(' AND ')} ORDER BY strength DESC LIMIT 30`)
        .all(...params) as any[];

      for (const r of rows) {
        if (!q || r.rendered.toLowerCase().includes(q) || r.rule_id.toLowerCase().includes(q)) {
          const capped = capWords(r.rendered, 42);
          results.push({
            id: r.id,
            kind: 'finding',
            text: capped,
            polarity: r.polarity,
            strength: r.strength,
            evidence: JSON.parse(r.evidence_json),
            tokens: estimateTokens(capped),
          });
        }
      }
    }

    if (scope === 'facts' || scope === 'all') {
      for (const f of this.ws.factSet.facts) {
        if (filters.planet && f.subject !== filters.planet && f.args.planet !== filters.planet) continue;
        if (filters.house !== undefined && f.houseFrom.lagna !== filters.house) continue;
        const raw = `${f.id} (${f.type}): ${JSON.stringify(f.args)} value=${f.value}`;
        if (!q || raw.toLowerCase().includes(q)) {
          const capped = capWords(raw, 42);
          results.push({
            id: f.id,
            kind: 'fact',
            text: capped,
            evidence: [f.id],
            tokens: estimateTokens(capped),
          });
        }
      }
    }

    return this.paginate(results, 8);
  }

  follow(id: string, rel?: string, depth: number = 1): ToolResult {
    const visited = new Set<string>([id]);
    let frontier = [id];
    const items: ToolItem[] = [];

    for (let d = 0; d < Math.min(2, depth); d++) {
      const nextFrontier: string[] = [];
      for (const nodeId of frontier) {
        const sql = rel
          ? 'SELECT * FROM edge WHERE (src = ? OR dst = ?) AND rel = ?'
          : 'SELECT * FROM edge WHERE (src = ? OR dst = ?)';
        const rows = (
          rel
            ? this.ws.db.prepare(sql).all(nodeId, nodeId, rel)
            : this.ws.db.prepare(sql).all(nodeId, nodeId)
        ) as { src: string; dst: string; rel: string }[];

        for (const row of rows) {
          const neighbor = row.src === nodeId ? row.dst : row.src;
          if (visited.has(neighbor)) continue;
          visited.add(neighbor);
          nextFrontier.push(neighbor);

          const fact = this.ws.getFact(neighbor);
          if (fact) {
            const text = capWords(`[${row.rel}] ${fact.id}: ${JSON.stringify(fact.args)} value=${fact.value}`, 42);
            items.push({
              id: fact.id,
              kind: fact.type,
              text,
              evidence: [fact.id],
              tokens: estimateTokens(text),
            });
          } else {
            const text = capWords(`[${row.rel}] -> ${neighbor}`, 42);
            items.push({
              id: neighbor,
              kind: 'node',
              text,
              tokens: estimateTokens(text),
            });
          }
        }
      }
      frontier = nextFrontier;
    }

    return this.paginate(items, 8);
  }

  search_knowledge(query: string, filters: KbSearchFilters = {}, k: number = 5): ToolResult {
    const rows = this.kb.searchKnowledge(query, filters, Math.min(10, k));
    const items: ToolItem[] = rows.map((r) => {
      const body = capWords(r.text, 165);
      const text = 'Editorial background. ' + body + (r.polarity ? ` [${r.polarity}]` : '');
      return {
        id: r.id,
        kind: r.type,
        text,
        tokens: estimateTokens(text),
      };
    });
    return this.paginate(items, k, undefined, true);
  }

  topic_plan(topicOrQuestion: string): ToolResult {
    const topic = this.kb.matchTopic(topicOrQuestion);
    this.activeTopic = topic;
    const items: ToolItem[] = topic.checklist.map((c) => {
      const text = capWords(`Checklist [w=${c.weight}]: ${c.path} (topic: ${topic.id})`, 42);
      return {
        id: `plan.${topic.id}.${c.path}`,
        kind: 'checklist',
        text,
        strength: c.weight * 20,
        tokens: estimateTokens(text),
      };
    });
    return this.paginate(items, 12);
  }

  window_scan(theme: string, fromIso?: string, toIso?: string): ToolResult {
    const from = (fromIso ?? new Date().toISOString()).slice(0, 10);
    const startMs = Date.parse(from);
    if (!Number.isFinite(startMs)) return this.paginate([]);
    const to = (toIso ?? new Date(startMs + 365 * 86400000).toISOString()).slice(0, 10);
    if (!Number.isFinite(Date.parse(to)) || to < from) return this.paginate([]);

    // A model can call window_scan directly without first opening a topic.
    const topic = this.kb.getTopic(theme) ?? (this.activeTopic?.themes.includes(theme) ? this.activeTopic : null);
    const targetHouses = new Set<number>(topic?.timing.activate_houses);
    if (!topic) {
      for (let h = 1; h <= 12; h++) {
        const hThemes = HOUSE_DEFAULT_THEMES[h as HouseNumber] ?? [];
        if ((hThemes as readonly string[]).includes(theme)) targetHouses.add(h);
      }
    }
    if (!targetHouses.size) return this.paginate([]);

    const spanDays = Math.max(1, (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
    const levelClause = spanDays > 540 ? 'p.level = 2' : 'p.level >= 2';
    const periodRows = this.ws.db
      .prepare(`SELECT p.*, parent.lord AS parent_lord FROM period p
        LEFT JOIN period parent ON parent.id = p.parent_id
        WHERE ${levelClause} AND p.end_utc > ? AND p.start_utc <= ? ORDER BY p.start_utc ASC LIMIT 80`)
      .all(from, to) as any[];

    const yoginiPeriods = this.engineSession?.getYogini().periods ?? [];
    const charaPeriods = this.engineSession?.getChara().periods ?? [];
    // A transit can activate the target house or the natal placement of its lord.
    const targetAndLordHouses = new Set<number>(targetHouses);
    for (const h of targetHouses) {
      const lordFact = this.ws.getFact(`lord.house${h}`);
      const placedH = Number(lordFact?.args.placedHouseLagna ?? 0);
      if (placedH >= 1 && placedH <= 12) targetAndLordHouses.add(placedH);
    }

    const windows: TimingWindow[] = [];

    for (const p of periodRows) {
      const lord = String(p.lord);
      const pl = this.ws.getFact(`placement.${lord}`);
      const placedHouse = Number(pl?.args.house ?? 1);
      const ownedHouses = String(pl?.args.ownedHouses ?? '')
        .split(',')
        .map(Number)
        .filter(Boolean);

      const activated = Array.from(new Set([placedHouse, ...ownedHouses])).filter((h) => targetHouses.has(h));
      // Adjacent dashas share a transition date. Show inclusive days within the requested range.
      const pStart = p.start_utc < from ? from : p.start_utc;
      const lastDay = new Date(Date.parse(p.end_utc) - 86400000).toISOString().slice(0, 10);
      const pEnd = lastDay > to ? to : lastDay;
      if (pEnd < pStart) continue;
      const midIso = new Date((Date.parse(pStart) + Date.parse(pEnd)) / 2).toISOString().slice(0, 10);
      const sky = this.engineSession?.getSlowTransitAtDateSync(midIso);
      const { doubleTransitActive, savGateBlocked } = evaluateDoubleTransit(targetAndLordHouses, sky);
      const midTransitNote = sky
        ? `, ${midIso} sky: Jup ${sky.jupiter.sign}(H${sky.jupiter.houseFromLagna},SAV ${sky.jupiter.sav}) + Sat ${sky.saturn.sign}(H${sky.saturn.houseFromLagna},SAV ${sky.saturn.sav})`
        : ', midpoint transits unavailable';

      let score = activated.length * 25;
      if (p.level === 2) score += 5;
      if (doubleTransitActive) score += 16;
      if (savGateBlocked) score -= 10;

      const mahaHouse = p.level === 2 && p.parent_lord
        ? Number(this.ws.getFact(`placement.${p.parent_lord}`)?.args.house ?? 0)
        : 0;
      const axis = mahaHouse >= 1 ? analyzeDashaAngularRelation(mahaHouse, placedHouse) : null;
      if (axis?.harmony === 'harmonious') score += 8;
      if (axis?.harmony === 'challenging') score -= 6;

      // Multi-dasha convergence check (Yogini + Chara)
      const yogMatch = yoginiPeriods.find(
        (y) => y.endDateIso > pStart && y.startDateIso <= pEnd && y.lord === lord,
      );
      const charaMatch = charaPeriods.find(
        (c) => c.endDateIso > pStart && c.startDateIso <= pEnd && SIGN_LORDS[c.signIndex] === lord,
      );
      if (yogMatch) score += 12;
      if (charaMatch) score += 12;

      const convNotes: string[] = [];
      if (yogMatch) convNotes.push(`Yogini=${yogMatch.name}`);
      if (charaMatch) convNotes.push(`Chara=${charaMatch.sign}`);
      if (doubleTransitActive) convNotes.push('DoubleTransit(Jup+Sat Drishti)');
      if (savGateBlocked) convNotes.push('SAV<25 brake');
      if (axis) convNotes.push(`MD-AD ${axis.axisLabel}(${axis.category})`);

      const reason = `L${p.level} ${lord} (${pStart}..${pEnd}) activates H[${activated.join(',') || 'none'}]${
        midTransitNote
      }${convNotes.length > 0 ? ` [${convNotes.join(', ')}]` : ''}`;

      windows.push({
        id: `scan.${p.id}.${pStart}.${pEnd}`,
        startUtc: pStart,
        endUtc: pEnd,
        lord,
        level: p.level,
        score,
        activatedHouses: activated,
        reason,
      });
    }

    // Select highest-signal windows spread across all 4 quarters of [from, to] so H2 is never crowded out by H1,
    // then restore strict chronological order for clear timeline narration.
    const spanStartMs = Date.parse(`${from.slice(0, 10)}T12:00:00Z`);
    const spanEndMs = Date.parse(`${to.slice(0, 10)}T12:00:00Z`);
    const spanMs = Math.max(1, spanEndMs - spanStartMs);
    const maxWins = 6;
    const pickedWin = new Set<TimingWindow>();

    if (windows.length <= maxWins) {
      for (const w of windows) pickedWin.add(w);
    } else {
      const buckets: TimingWindow[][] = [[], [], [], []];
      for (const w of windows) {
        const sMs = Date.parse(`${w.startUtc.slice(0, 10)}T12:00:00Z`);
        const eMs = Date.parse(`${w.endUtc.slice(0, 10)}T12:00:00Z`);
        const midMs = Number.isFinite(sMs) && Number.isFinite(eMs) ? (sMs + eMs) / 2 : sMs;
        const ratio = Number.isFinite(midMs) ? Math.max(0, Math.min(0.9999, (midMs - spanStartMs) / spanMs)) : 0;
        buckets[Math.min(3, Math.floor(ratio * 4))]!.push(w);
      }
      for (const b of buckets) {
        if (b.length === 0) continue;
        b.sort((a, x) => x.score - a.score);
        pickedWin.add(b[0]!);
      }
      const byScore = [...windows].sort((a, b) => b.score - a.score);
      for (const w of byScore) {
        if (pickedWin.size >= maxWins) break;
        pickedWin.add(w);
      }
    }

    const topBatch = Array.from(pickedWin).sort((a, b) => a.startUtc.localeCompare(b.startUtc));
    const items: ToolItem[] = topBatch.map((w) => {
      const text = capWords(w.reason, 42);
      return {
        id: w.id,
        kind: 'timing_window',
        text,
        strength: Math.min(100, w.score),
        evidence: [w.id],
        tokens: estimateTokens(text),
      };
    });

    return this.returnWindows(items, topBatch, 8);
  }

  ledger_add(claim: string, evidenceIds: string[], confidence: number = 0.85): ToolResult {
    // Only accept evidence IDs that actually exist in chart.db or scanned windows
    const validIds = evidenceIds.filter((eid) => {
      if (this.ws.getFact(eid)) return true;
      const fRow = this.ws.db.prepare('SELECT id FROM finding WHERE id = ? OR rule_id = ?').get(eid, eid);
      if (fRow) return true;
      const pRow = this.ws.db.prepare('SELECT id FROM period WHERE id = ?').get(eid);
      if (pRow) return true;
      if (this.scannedWindows.some((w) => w.id === eid)) return true;
      return false;
    });

    const entry: LedgerEntry = {
      id: `ledger.${this.ledger.length + 1}`,
      claim,
      evidenceIds: validIds,
      confidence,
    };
    this.ledger.push(entry);

    const text = capWords(`Recorded ${entry.id} with ${validIds.length}/${evidenceIds.length} valid evidence IDs.`, 42);
    const items: ToolItem[] = [{ id: entry.id, kind: 'ledger', text, evidence: validIds, tokens: estimateTokens(text) }];
    const budget = this.consumeBudget(items);
    return { items, budget };
  }

  ledger_status(): ToolResult {
    const checklist = this.activeTopic?.checklist ?? [];
    const covered: string[] = [];
    const uncovered: string[] = [];

    for (const item of checklist) {
      const base = item.path.split('?')[0]!;
      if (this.visitedPaths.has(item.path) || this.visitedPaths.has(base)) {
        covered.push(item.path);
      } else {
        uncovered.push(item.path);
      }
    }

    const text = capWords(
      `Ledger entries: ${this.ledger.length}. Covered (${covered.length}/${checklist.length}): ${covered.join(', ') || 'none'}. Uncovered: ${uncovered.join(', ') || 'none'}.`,
      42,
    );
    const items: ToolItem[] = [{ id: 'ledger.status', kind: 'status', text, tokens: estimateTokens(text) }];
    const budget = this.consumeBudget(items);
    return { items, budget };
  }

  finish(): ToolResult {
    this.finished = true;
    const text = `Exploration finished with ${this.ledger.length} claims and ${this.scannedWindows.length} timing windows.`;
    return {
      items: [{ id: 'finish', kind: 'status', text, tokens: estimateTokens(text) }],
      budget: { stepsLeft: this.stepsLeft, tokensLeft: this.tokensLeft },
    };
  }

  getLedger(): LedgerEntry[] {
    return [...this.ledger];
  }

  getScannedWindows(): TimingWindow[] {
    return [...this.scannedWindows];
  }

  getUncoveredChecklist(): string[] {
    if (!this.activeTopic) return [];
    return this.activeTopic.checklist
      .map((c) => c.path)
      .filter((p) => !this.visitedPaths.has(p) && !this.visitedPaths.has(p.split('?')[0]!));
  }

  getActiveTopic(): TopicMap | null {
    return this.activeTopic;
  }

  isFinished(): boolean {
    return this.finished;
  }

  // --- DeepAgent Full Engine & Composite Synthesis Tools ---

  inspect_varga(varga: string, planet?: string): ToolResult {
    if (!this.engineSession) {
      return this.read(`/vargas/${varga.toLowerCase()}/${planet ? `planets/${planet}` : 'houses/1'}`);
    }
    const vType = varga.toUpperCase() as VargaType;
    const chart = this.engineSession.getVargaChart(vType);
    const list = planet ? chart.placements.filter((p) => p.planet === planet.toLowerCase()) : chart.placements;
    const items: ToolItem[] = list.map((p) => {
      const id = `varga.${vType.toLowerCase()}.${p.planet}`;
      const text = capWords(
        `${vType} (Lagna ${chart.lagnaSign}): ${p.planet} in ${p.sign} (H${p.house})${p.vargottama ? ' [Vargottama]' : ''}.`,
        42,
      );
      return { id, kind: 'varga', text, evidence: [id], tokens: estimateTokens(text) };
    });
    return this.paginate(items, 12);
  }

  inspect_kp_chalit(target?: string): ToolResult {
    if (!this.engineSession) {
      return this.paginate([], 8);
    }
    const items: ToolItem[] = [];
    const kp = this.engineSession.getKpPlacements();
    const kpChart = this.engineSession.getKpChart();
    const chalit = this.engineSession.getChalit();
    const cleanTarget = target?.toLowerCase().trim();

    const KP_DOMAINS: readonly KpDomain[] = [
      'career', 'wealth', 'marriage', 'health', 'education', 'property', 'children', 'foreign', 'spirituality',
    ];
    if (cleanTarget && (KP_DOMAINS as readonly string[]).includes(cleanTarget)) {
      const promise = evaluateKpDomainPromise(kpChart, cleanTarget as KpDomain);
      items.push({
        id: `kp.domain.${cleanTarget}`,
        kind: 'kp',
        text: capWords(promise.summary, 58),
        evidence: [`kp.domain.${cleanTarget}`],
        tokens: 44,
      });
    }

    const targets =
      cleanTarget && !(KP_DOMAINS as readonly string[]).includes(cleanTarget)
        ? [cleanTarget]
        : ['lagna', ...PLANET_IDS];

    for (const key of targets) {
      const k = kp[key];
      if (!k) continue;
      const pSig = kpChart.planets[key as keyof typeof kpChart.planets];
      const sigStr = pSig
        ? ` | Placidus H${pSig.cuspalHouse}, Signifies H[${pSig.signifiesHouses.join(',')}]${pSig.isUntenanted ? ' [Untenanted Strong]' : ''}`
        : '';
      const id = `kp.${key}`;
      const text = capWords(
        `KP ${key}: StarLord=${k.starLord}, SubLord=${k.subLord}, SubSub=${k.subSubLord}${sigStr}.`,
        48,
      );
      items.push({ id, kind: 'kp', text, evidence: [id], tokens: estimateTokens(text) });
    }

    if (!cleanTarget || (KP_DOMAINS as readonly string[]).includes(cleanTarget)) {
      const cslLine = kpChart.cusps
        .map((c) => `H${c.house}:${c.subLord}(${c.starLord})`)
        .join(', ');
      items.push({
        id: 'kp.cusps.overview',
        kind: 'kp',
        text: capWords(
          `${kpChart.houseSystem.toUpperCase()} Cuspal Sub-Lords (CSL(Star)): ${cslLine}.`,
          60,
        ),
        evidence: ['kp.cusps.overview'],
        tokens: 46,
      });
      items.push({
        id: 'kp.node_agency',
        kind: 'kp',
        text: capWords(
          `KP Node Agency — Rahu reps [${kpChart.nodeAgency.rahu.effectiveAgents.join(',')}]; Ketu reps [${kpChart.nodeAgency.ketu.effectiveAgents.join(',')}]. Untenanted: [${kpChart.untenantedPlanets.join(',') || 'none'}].`,
          52,
        ),
        evidence: ['kp.node_agency'],
        tokens: 38,
      });
    }

    if (!target && chalit?.bhavas?.length) {
      const b1 = chalit.bhavas[0]!;
      items.push({
        id: 'chalit.bhavas',
        kind: 'chalit',
        text: capWords(
          `Sripati Chalit H1 Madhya=${b1.midBhavaDeg.toFixed(1)}° (${b1.sign}), Begin=${b1.bhavaBeginDeg.toFixed(1)}°.`,
          42,
        ),
        evidence: ['chalit.bhavas'],
        tokens: 18,
      });
    }
    return this.paginate(items, 14);
  }

  inspect_strengths(
    kind:
      | 'shadbala'
      | 'bhavabala'
      | 'ashtakvarga'
      | 'avasthas'
      | 'friendship'
      | 'vaisheshikamsa'
      | 'pushkara'
      | 'navatara'
      | 'special_nakshatras'
      | 'kakshya'
      | 'vedha',
    target?: string,
  ): ToolResult {
    const items: ToolItem[] = [];
    const tLower = target?.toLowerCase();

    if (kind === 'vaisheshikamsa') {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'vaisheshikamsa');
      const list = tLower ? facts.filter((f) => f.subject === tLower || f.args.graha === tLower) : facts;
      for (const f of list) {
        const text = capWords(
          `${String(f.args.graha).toUpperCase()}: ${f.args.tierName} (${f.args.vargaCount}/10 Vargas: ${f.args.dignifiedVargas})${f.args.vargottama ? ' [Vargottama]' : ''}.`,
          42,
        );
        items.push({ id: f.id, kind: 'strength', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
      return this.paginate(items, 12);
    }

    if (kind === 'pushkara') {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'pushkara');
      const list = tLower ? facts.filter((f) => f.subject === tLower || f.args.graha === tLower) : facts;
      for (const f of list) {
        const text = capWords(
          `${String(f.args.graha).toUpperCase()}: ${f.args.description}.`,
          42,
        );
        items.push({ id: f.id, kind: 'strength', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
      return this.paginate(items, 12);
    }

    if (kind === 'navatara') {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'navatara');
      const list = tLower ? facts.filter((f) => f.subject === tLower || f.args.graha === tLower) : facts;
      for (const f of list) {
        const text = capWords(
          `${String(f.subject).toUpperCase()}: ${f.args.taraLabel} Tara (${f.args.englishLabel}) in ${f.args.paryaya} cycle — ${f.args.category}.`,
          42,
        );
        items.push({ id: f.id, kind: 'strength', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
      return this.paginate(items, 12);
    }

    if (kind === 'special_nakshatras') {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'special_nakshatra');
      const list = tLower ? facts.filter((f) => f.subject === tLower || f.args.key === tLower) : facts;
      for (const f of list) {
        const occ = f.args.occupants ? ` [Occupied by: ${f.args.occupants}]` : '';
        const text = capWords(
          `${f.args.name} (${f.args.sanskritName}): ${String(f.args.nakshatra).toUpperCase()} (#${f.value} from Janma) — ${f.args.domain}${occ}.`,
          42,
        );
        items.push({ id: f.id, kind: 'strength', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
      return this.paginate(items, 12);
    }

    if (kind === 'kakshya') {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'kakshya');
      const list = tLower ? facts.filter((f) => f.subject === tLower || f.args.planet === tLower) : facts;
      for (const f of list) {
        const text = capWords(String(f.args.explanation ?? `${f.subject} Kakshya`), 42);
        items.push({ id: f.id, kind: 'strength', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
      return this.paginate(items, 12);
    }

    if (kind === 'vedha') {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'vedha');
      const list = tLower ? facts.filter((f) => f.subject === tLower || f.args.planet === tLower) : facts;
      for (const f of list) {
        const text = capWords(String(f.args.explanation ?? `${f.subject} Vedha`), 42);
        items.push({ id: f.id, kind: 'strength', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
      return this.paginate(items, 12);
    }

    if (!this.engineSession) {
      return this.read(kind === 'bhavabala' || kind === 'ashtakvarga' ? '/strength/houses' : '/strength/planets');
    }

    if (kind === 'shadbala') {
      const sb = this.engineSession.getShadbala();
      for (const [p, s] of Object.entries(sb.planets)) {
        if (tLower && p !== tLower) continue;
        const id = `strength.${p}`;
        const subBreakdown = tLower
          ? ` [Sthana=${s.sthanaBala.toFixed(0)}, Dig=${s.digBala.toFixed(0)}, Kala=${s.kalaBala.toFixed(0)}, Chesta=${s.chestaBala.toFixed(0)}, Naisargika=${s.naisargikaBala.toFixed(0)}, Drik=${s.drikBala.toFixed(0)}]`
          : '';
        const text = capWords(
          `Shadbala ${p}: ${s.shadbalaInRupas.toFixed(2)}/${s.minimumRequirement} Rupas (ratio ${s.strengthRatio.toFixed(2)}, rank #${s.rank})${subBreakdown}.`,
          42,
        );
        items.push({ id, kind: 'strength', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'bhavabala') {
      const sb = this.engineSession.getShadbala();
      for (const b of sb.bhavas) {
        if (tLower && `house${b.house}` !== tLower && String(b.house) !== tLower) continue;
        const id = `strength.house${b.house}`;
        const text = capWords(
          `BhavaBala H${b.house}: ${b.bhavInRupas.toFixed(2)} Rupas (rank #${b.rank}).`,
          42,
        );
        items.push({ id, kind: 'strength', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'ashtakvarga') {
      const av = this.engineSession.getAshtakvarga();
      if (tLower && av.bhinna[tLower as keyof typeof av.bhinna]) {
        const bav = av.bhinna[tLower as keyof typeof av.bhinna];
        bav.forEach((bindus, idx) => {
          const sign = SIGN_IDS[idx]!;
          const id = `bav.${tLower}.${sign}`;
          const text = capWords(`BAV ${tLower} in ${sign}: ${bindus}/8 bindus.`, 42);
          items.push({ id, kind: 'ashtakvarga', text, evidence: [id], tokens: estimateTokens(text) });
        });
      } else {
        av.sarva.forEach((bindus, idx) => {
          const sign = SIGN_IDS[idx]!;
          if (tLower && sign !== tLower) return;
          const id = `sav.${sign}`;
          const text = capWords(`SAV ${sign}: ${bindus} bindus (avg 28; >=30 strong, <=22 weak).`, 42);
          items.push({ id, kind: 'ashtakvarga', text, evidence: [id], tokens: estimateTokens(text) });
        });
      }
    } else if (kind === 'avasthas') {
      const avas = this.engineSession.getAvasthas();
      const extAvas = computeExtendedAvasthas(this.engineSession.natal);
      const extMap = new Map(extAvas.map((e) => [e.planet, e]));
      for (const [p, a] of Object.entries(avas)) {
        if (tLower && p !== tLower) continue;
        const ext = extMap.get(p as PlanetId);
        const laj = ext?.lajjitadi.length ? `, Lajjitadi=[${ext.lajjitadi.join('; ')}]` : '';
        const say = ext ? `, Sayanaadi=${ext.sayanaadiName} (${ext.sayanaadiMeaning})` : '';
        const ov = ext?.specialOverride ? ` [${ext.specialOverride}]` : '';
        const id = `avastha.${p}`;
        const text = capWords(
          `Avastha ${p}: Baladi=${a.baladi}, Jagrat=${a.jagrat}, Deeptadi=${a.deeptadi}${say}${laj}${ov}.`,
          56,
        );
        items.push({ id, kind: 'avastha', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'friendship') {
      const fr = this.engineSession.getFriendships();
      for (const [p, row] of Object.entries(fr)) {
        if (tLower && p !== tLower) continue;
        const id = `friendship.${p}`;
        const summary = Object.entries(row)
          .map(([other, rel]) => `${other}:${rel}`)
          .join(', ');
        const text = capWords(`Pancha-Mitra ${p}: ${summary}.`, 42);
        items.push({ id, kind: 'friendship', text, evidence: [id], tokens: estimateTokens(text) });
      }
    }
    return this.paginate(items, 12);
  }

  inspect_natal_lore(
    kind:
      | 'yogas'
      | 'doshas'
      | 'aspects'
      | 'karakas'
      | 'avakahada'
      | 'ghatak'
      | 'upagrahas'
      | 'arudha'
      | 'sahams'
      | 'special_lagnas',
  ): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const items: ToolItem[] = [];

    if (kind === 'yogas' || kind === 'doshas') {
      const all = this.engineSession.getYogas();
      if (kind === 'doshas') {
        for (const y of all.filter((x) => x.category === 'dosha')) {
          const id = `yoga.${y.id}`;
          const text = capWords(`${y.name} (${y.category}, ${y.strength}): ${y.description}`, 42);
          items.push({ id, kind: y.category, text, evidence: [id], tokens: estimateTokens(text) });
        }
      } else {
        // 4-Factor Graded Yogas (PVR Ch. 11.7.2) + Extended Classical Yogas (Naabhasa, Tapaswi, Raja Sambandha, Kalpadruma)
        const graded = gradeDetectedYogas(
          this.engineSession.natal,
          all,
          this.engineSession.getShadbala(),
          this.engineSession.getArudhaPadas(),
        );
        for (const g of graded) {
          const text = capWords(g.summary, 48);
          items.push({ id: g.id, kind: g.category, text, evidence: [g.id], tokens: estimateTokens(text) });
        }
        const extended = detectExtendedClassicalYogas(
          this.engineSession.natal,
          this.engineSession.getKarakas(),
          this.engineSession.getVargaChart('D9').placements,
        );
        for (const ex of extended) {
          const text = capWords(ex.summary, 48);
          items.push({ id: ex.id, kind: ex.category, text, evidence: [ex.id], tokens: estimateTokens(text) });
        }
        // Fallback if no present yogas were graded
        if (items.length === 0) {
          for (const y of all.filter((x) => x.category !== 'dosha').slice(0, 6)) {
            const id = `yoga.${y.id}`;
            const text = capWords(`${y.name} (${y.category}, ${y.strength}): ${y.description}`, 42);
            items.push({ id, kind: y.category, text, evidence: [id], tokens: estimateTokens(text) });
          }
        }
      }
    } else if (kind === 'karakas') {
      for (const k of this.engineSession.getKarakas()) {
        const id = `karaka.${k.karaka.toLowerCase()}`;
        const text = capWords(`${k.karaka} (${k.role}): ${k.graha} at ${k.degInSign.toFixed(2)}° in ${k.sign}.`, 42);
        items.push({ id, kind: 'karaka', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'aspects') {
      for (const a of this.engineSession.getMutualAspects().slice(0, 12)) {
        const id = `aspect.${a.body1}.${a.body2}`;
        const text = capWords(
          `${a.body1}-${a.body2} ${a.aspect.name} (orb ${a.diffFromExact.toFixed(1)}°): ${a.aspect.nature}.`,
          42,
        );
        items.push({ id, kind: 'aspect', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'avakahada') {
      const av = this.engineSession.getAvakahada();
      const text = capWords(
        `Avakahada: Varna=${av.varna}, Vashya=${av.vasya}, Yoni=${av.yoni}, Gana=${av.gana}, Nadi=${av.nadi}, Paya=${av.paya}.`,
        42,
      );
      items.push({ id: 'avakahada', kind: 'avakahada', text, evidence: ['avakahada'], tokens: estimateTokens(text) });
    } else if (kind === 'ghatak') {
      const gh = this.engineSession.getGhatak();
      items.push({
        id: 'ghatak.favourable',
        kind: 'ghatak',
        text: capWords(
          `Favourable: LuckyNum=${gh.favourable.luckyNumber}, GoodNums=[${gh.favourable.goodNumbers.join(',')}], LuckyDays=[${gh.favourable.luckyDays.join(',')}], GoodPlanets=[${gh.favourable.goodPlanets.join(',')}], Stone=${gh.favourable.luckyStone}, Metal=${gh.favourable.luckyMetal}.`,
          42,
        ),
        evidence: ['ghatak.favourable'],
        tokens: 28,
      });
      items.push({
        id: 'ghatak.avoid',
        kind: 'ghatak',
        text: capWords(
          `Ghatak (Friction): Day=${gh.ghatak.badDay}, Rashi=${gh.ghatak.badRasi}, Nakshatra=${gh.ghatak.badNakshatra}, Tithi=${gh.ghatak.badTithi}, Lagna=${gh.ghatak.badLagna}, EvilNums=[${gh.favourable.evilNumbers.join(',')}].`,
          42,
        ),
        evidence: ['ghatak.avoid'],
        tokens: 26,
      });
    } else if (kind === 'upagrahas') {
      for (const u of this.engineSession.getUpagrahas()) {
        const id = `upagraha.${u.id}`;
        const text = capWords(
          `Upagraha ${u.name}: ${u.sign} ${u.degInSign}° (H${u.houseFromLagna}, ${u.nakshatra}).`,
          42,
        );
        items.push({ id, kind: 'upagraha', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'arudha') {
      for (const a of this.engineSession.getArudhaPadas()) {
        const id = `arudha.${a.code.toLowerCase()}`;
        const text = capWords(
          `${a.code} (${a.name}): ${a.sign} (H${a.houseFromLagna} from Lagna, lord ${a.lord}${a.exceptionApplied ? ', 1/7 exception' : ''}).`,
          42,
        );
        items.push({ id, kind: 'arudha', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'sahams') {
      const sahamsList = this.engineSession.getSahams().sahamsList;
      for (const s of sahamsList) {
        const id = `saham.${s.id}`;
        const text = capWords(
          `${s.name} Saham (${s.sanskritName}) at ${s.formatted} in H${s.houseFromLagna}: Lord ${s.lord.toUpperCase()} [${s.category}, ${s.fructification} fructification]. ${s.assessment}.`,
          42,
        );
        items.push({ id, kind: 'saham', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else if (kind === 'special_lagnas') {
      for (const sl of this.engineSession.getSpecialLagnas()) {
        const id = `special_lagna.${sl.id}`;
        const text = capWords(
          `${sl.code} (${sl.name}): ${sl.sign} ${sl.degInSign.toFixed(1)}° (H${sl.houseFromLagna} Lagna, H${sl.houseFromMoon} Moon) — ${sl.signification}.`,
          42,
        );
        items.push({ id, kind: 'special_lagna', text, evidence: [id], tokens: estimateTokens(text) });
      }
    }
    return this.paginate(items, 12);
  }

  inspect_arudhas(target?: string, varga?: string, includeGrahaArudhas?: boolean): ToolResult {
    const items: ToolItem[] = [];
    const requestedVarga = (varga ?? 'D1').toUpperCase();
    const vType: VargaType = (VARGA_TYPES as readonly string[]).includes(requestedVarga)
      ? (requestedVarga as VargaType)
      : 'D1';

    if (this.engineSession) {
      const wantGraha =
        includeGrahaArudhas ??
        (target ? (PLANET_IDS as readonly string[]).includes(target.toLowerCase()) : vType !== 'D1');
      const report = computeVargaArudhaReport(this.engineSession.natal, vType, wantGraha);
      const tLow = target?.toLowerCase().trim();
      const vPrefix = vType === 'D1' ? '' : `${vType.toLowerCase()}.`;

      const matchingBhavas = tLow
        ? report.bhavaArudhas.filter(
            (a) => a.code.toLowerCase() === tLow || `h${a.house}` === tLow,
          )
        : report.bhavaArudhas;

      for (const a of matchingBhavas) {
        const id = `arudha.${vPrefix}${a.code.toLowerCase()}`;
        const occStr = a.occupants.length ? ` [occ: ${a.occupants.join(', ')}]` : '';
        const text = capWords(
          `${vType} ${a.code} (${a.name}): in ${a.arudhaSign} (H${a.houseFromVargaLagna} from ${vType} Lagna ${report.vargaLagnaSign}), lord ${a.lord}${occStr}${a.exceptionApplied ? ' [1st/7th exception]' : ''}.`,
          46,
        );
        items.push({ id, kind: 'arudha', text, evidence: [id], tokens: estimateTokens(text) });
      }

      // AL & UL strategic diagnostics when inspecting general chart or specifically AL/UL
      if (!tLow || tLow === 'al') {
        const al = report.alAnalysis;
        const id = `arudha.${vPrefix}al.diagnostics`;
        const text = capWords(
          `${vType} AL (${al.alSign}): 11th gains (${al.gainsFromAL11.sign}: ${al.gainsFromAL11.occupants.join(',') || 'empty'}) vs 12th loss (${al.lossFromAL12.sign}: ${al.lossFromAL12.occupants.join(',') || 'empty'}). ${al.thirdAndSixthFromAL.materialRiseSignal}`,
          52,
        );
        items.push({ id, kind: 'arudha', text, evidence: [id], tokens: estimateTokens(text) });
      }
      if (!tLow || tLow === 'ul') {
        const ul = report.ulAnalysis;
        const id = `arudha.${vPrefix}ul.diagnostics`;
        const text = capWords(
          `${vType} UL (${ul.ulSign}): 2nd sustenance (${ul.sustenance2ndFromUL.sign}, lord ${ul.sustenance2ndFromUL.lord}, occ ${ul.sustenance2ndFromUL.occupants.join(',') || 'none'}), 8th longevity (${ul.longevity8thFromUL.sign}, lord ${ul.longevity8thFromUL.lord}). ${ul.alUlNote}`,
          54,
        );
        items.push({ id, kind: 'arudha', text, evidence: [id], tokens: estimateTokens(text) });
      }

      // Graha Arudhas (subjective feeling/perception plane per PVR Ch. 9.4)
      if (report.grahaArudhas?.length) {
        const matchingGrahas = tLow
          ? report.grahaArudhas.filter((g) => g.planet === tLow)
          : report.grahaArudhas;
        for (const ga of matchingGrahas) {
          const id = `graha_arudha.${vType.toLowerCase()}.${ga.planet}`;
          const text = capWords(
            `${vType} Graha Arudha ${ga.planet}: in ${ga.arudhaSign} (H${ga.houseFromVargaLagna} from ${vType} Lagna; own sign ${ga.chosenOwnSign}${ga.exceptionApplied ? ', 1st/7th exception' : ''}) — ${ga.perceptionDomain}.`,
            48,
          );
          items.push({ id, kind: 'arudha', text, evidence: [id], tokens: estimateTokens(text) });
        }
      }
    } else {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'arudha');
      const list = target
        ? facts.filter((f) => f.id === `arudha.${target.toLowerCase()}` || String(f.args.code).toLowerCase() === target.toLowerCase())
        : facts;
      for (const f of list) {
        const text = capWords(
          `${f.args.code} (${f.args.name}): in ${f.args.sign} (H${f.args.houseFromLagna} from Lagna), lord ${f.args.lord}${f.args.exceptionApplied ? ' [1st/7th exception applied]' : ''}.`,
          42,
        );
        items.push({ id: f.id, kind: 'arudha', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
    }
    return this.paginate(items, 16);
  }

  inspect_karakas(target?: string): ToolResult {
    const items: ToolItem[] = [];
    if (this.engineSession) {
      const karakas = this.engineSession.getKarakas();
      const list = target
        ? karakas.filter(
            (k) =>
              k.karaka.toLowerCase() === target.toLowerCase() ||
              k.graha.toLowerCase() === target.toLowerCase(),
          )
        : karakas;
      for (const k of list) {
        const id = `karaka.${k.karaka.toLowerCase()}`;
        const text = capWords(`${k.karaka} (${k.role}): ${k.graha} at ${k.degInSign.toFixed(2)}° in ${k.sign}.`, 42);
        items.push({ id, kind: 'karaka', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else {
      const facts = this.ws.factSet.facts.filter((f) => f.type === 'karaka');
      const list = target
        ? facts.filter(
            (f) =>
              f.id === `karaka.${target.toLowerCase()}` ||
              String(f.args.karaka).toLowerCase() === target.toLowerCase() ||
              String(f.subject).toLowerCase() === target.toLowerCase(),
          )
        : facts;
      for (const f of list) {
        const text = capWords(`${f.args.karaka}: ${f.subject} in ${f.args.sign} (H${f.args.house} from Lagna).`, 42);
        items.push({ id: f.id, kind: 'karaka', text, evidence: [f.id], tokens: estimateTokens(text) });
      }
    }
    return this.paginate(items, 10);
  }

  inspect_dashas(
    system:
      | 'vimshottari'
      | 'yogini'
      | 'chara'
      | 'sudarshana'
      | 'narayana'
      | 'sudasa'
      | 'drigdasa'
      | 'shoola'
      | 'kalachakra'
      | 'ashtottari',
    fromIso?: string,
    toIso?: string,
    varga?: string,
  ): ToolResult {
    if (!this.engineSession) return this.read('/periods/current');
    // Smart forward default horizon when omitted: [today .. today + 24m] (PDs up to +18m)
    // so forward lookups NEVER waste half the page budget on past months and always cover full next-year H1+H2!
    const nowDt = new Date();
    const defaultToDt = new Date(nowDt);
    defaultToDt.setUTCMonth(defaultToDt.getUTCMonth() + 24);
    const pdToDt = new Date(nowDt);
    pdToDt.setUTCMonth(pdToDt.getUTCMonth() + 18);

    const from = fromIso ?? (system === 'vimshottari' ? nowDt.toISOString().slice(0, 10) : '1900-01-01');
    const to = toIso ?? (system === 'vimshottari' ? defaultToDt.toISOString().slice(0, 10) : '2150-01-01');
    const pdCutoff = toIso ?? pdToDt.toISOString().slice(0, 10);
    const items: ToolItem[] = [];
    const discoveredWindows: TimingWindow[] = [];

    if (system === 'vimshottari') {
      const tree = this.engineSession.getVimshottari();
      // Engine end dates are exclusive. Timing cards show the last active calendar day.
      const lastDay = (end: string) => new Date(Date.parse(end) - 86400000).toISOString().slice(0, 10);
      const mdAdItems: ToolItem[] = [];
      const pdItems: ToolItem[] = [];
      for (const m of tree.periods) {
        if (m.endDateIso <= from || m.startDateIso > to) continue;
        const mdLord = m.lord.toLowerCase() as PlanetId;
        const mdHouse = Number(this.ws.getFact(`placement.${mdLord}`)?.args.house ?? 0);
        const tripod = evaluateRathTripodAndDrekkana(this.engineSession.natal, mdLord);
        const mdQuirks = analyzeKnRaoDashaQuirks(this.engineSession.natal, mdLord);
        const mdFlagNote = mdQuirks.isDifficultMdStar ? ' [Table 19A Difficult MD]' : '';
        const mId = `vim.l1.${m.lord}.${m.startDateIso.slice(0, 10)}`;
        const mText = capWords(
          `Vimshottari MD ${m.lord} (H${mdHouse || '?'} Lagna, H${tripod.mdFromSun} Sun, peak ${tripod.mdDrekkanaTiming}): ${m.startDateIso.slice(0, 10)}..${lastDay(m.endDateIso)}${mdFlagNote}.`,
          52,
        );
        mdAdItems.push({ id: mId, kind: 'dasha', text: mText, evidence: [mId], tokens: estimateTokens(mText) });
        discoveredWindows.push({
          id: mId,
          startUtc: m.startDateIso.slice(0, 10),
          endUtc: lastDay(m.endDateIso),
          lord: m.lord,
          level: 1,
          score: 70,
          activatedHouses: mdHouse ? [mdHouse] : [],
          reason: `Vimshottari ${m.lord} Mahadasha`,
        });
        for (const a of m.subPeriods ?? []) {
          if (a.endDateIso <= from || a.startDateIso > to) continue;
          const adLord = a.lord.toLowerCase() as PlanetId;
          const adHouse = Number(this.ws.getFact(`placement.${adLord}`)?.args.house ?? 0);
          const axis =
            mdHouse >= 1 && adHouse >= 1 ? analyzeDashaAngularRelation(mdHouse, adHouse) : null;
          const adTripod = evaluateRathTripodAndDrekkana(this.engineSession.natal, mdLord, adLord);
          const adQuirks = analyzeKnRaoDashaQuirks(this.engineSession.natal, mdLord, adLord);
          const extraFlags = adQuirks.flags.filter((f) => !f.startsWith('Table 19A')).slice(0, 2);
          const axisNote = axis
            ? ` [Axis ${axis.axisLabel} ${axis.category}, H${adTripod.adFromMoon} Moon${
                extraFlags.length ? `; ${extraFlags.join('; ')}` : ''
              }]`
            : '';
          const aId = `vim.l2.${a.lord}.${a.startDateIso.slice(0, 10)}`;
          const aText = capWords(
            `Vimshottari ${m.lord}-${a.lord} AD: ${a.startDateIso.slice(0, 10)}..${lastDay(a.endDateIso)}${axisNote}.`,
            56,
          );
          mdAdItems.push({ id: aId, kind: 'dasha', text: aText, evidence: [aId], tokens: estimateTokens(aText) });
          discoveredWindows.push({
            id: aId,
            startUtc: a.startDateIso.slice(0, 10),
            endUtc: lastDay(a.endDateIso),
            lord: `${m.lord}-${a.lord}`,
            level: 2,
            score: 75,
            activatedHouses: [mdHouse, adHouse].filter((h) => h >= 1),
            reason: `Vimshottari ${m.lord}-${a.lord} Antardasha`,
          });
          for (const pr of a.subPeriods ?? []) {
            if (pr.endDateIso <= from || pr.startDateIso > pdCutoff) continue;
            const pId = `vim.l3.${pr.lord}.${pr.startDateIso.slice(0, 10)}`;
            const pText = capWords(
              `Vimshottari ${m.lord}-${a.lord}-${pr.lord} PD: ${pr.startDateIso.slice(0, 10)}..${lastDay(pr.endDateIso)}.`,
              42,
            );
            pdItems.push({ id: pId, kind: 'dasha', text: pText, evidence: [pId], tokens: estimateTokens(pText) });
            discoveredWindows.push({
              id: pId,
              startUtc: pr.startDateIso.slice(0, 10),
              endUtc: lastDay(pr.endDateIso),
              lord: `${m.lord}-${a.lord}-${pr.lord}`,
              level: 3,
              score: 68,
              activatedHouses: [mdHouse, adHouse].filter((h) => h >= 1),
              reason: `Vimshottari ${m.lord}-${a.lord}-${pr.lord} Pratyantardasha`,
            });
          }
        }
      }
      // Emit ALL MDs & ADs across the full 24-month horizon FIRST, followed by Level-3 PDs
      items.push(...mdAdItems, ...pdItems);
    } else if (system === 'yogini') {
      const tree = this.engineSession.getYogini();
      for (const p of tree.periods) {
        if (p.endDateIso < from || p.startDateIso > to) continue;
        const id = `yogini.${p.name.toLowerCase()}.${p.startDateIso.slice(0, 10)}`;
        const text = capWords(`Yogini ${p.name} (${p.lord}): ${p.startDateIso.slice(0, 10)}..${p.endDateIso.slice(0, 10)}.`, 42);
        items.push({ id, kind: 'dasha', text, evidence: [id], tokens: estimateTokens(text) });
        discoveredWindows.push({
          id,
          startUtc: p.startDateIso.slice(0, 10),
          endUtc: p.endDateIso.slice(0, 10),
          lord: p.lord,
          level: 1,
          score: 65,
          activatedHouses: [],
          reason: `Yogini ${p.name} (${p.lord})`,
        });
      }
    } else if (system === 'chara') {
      const tree = this.engineSession.getChara();
      for (const p of tree.periods) {
        if (p.endDateIso < from || p.startDateIso > to) continue;
        const id = `chara.${p.sign.toLowerCase()}.${p.startDateIso.slice(0, 10)}`;
        const text = capWords(`Chara Dasha ${p.sign} (${p.years}y): ${p.startDateIso.slice(0, 10)}..${p.endDateIso.slice(0, 10)}.`, 42);
        items.push({ id, kind: 'dasha', text, evidence: [id], tokens: estimateTokens(text) });
        discoveredWindows.push({
          id,
          startUtc: p.startDateIso.slice(0, 10),
          endUtc: p.endDateIso.slice(0, 10),
          lord: p.sign,
          level: 1,
          score: 65,
          activatedHouses: [],
          reason: `Jaimini Chara Dasha ${p.sign}`,
        });
      }
    } else if (system === 'sudarshana') {
      const sc = this.engineSession.getSudarshana(fromIso);
      const cur = sc.currentDasha;
      const ev = cur.evaluation;
      items.push({
        id: `sudarshana.year.h${cur.mahadashaHouse}`,
        kind: 'dasha',
        text: capWords(
          `Sudarshana Chakra (Age ${cur.ageInYears.toFixed(1)}): Year H${cur.mahadashaHouse}, Month H${cur.antardashaHouse}, 2.5d H${cur.pratyantardashaHouse}. Net=${ev.netFavorability} (Lagna=${ev.fromLagna.score}, Moon=${ev.fromMoon.score}, Sun=${ev.fromSun.score}).`,
          42,
        ),
        evidence: [`sudarshana.year.h${cur.mahadashaHouse}`],
        tokens: 34,
      });
      if (ev.fromLagna.factors.length > 0) {
        const id = `sudarshana.lagna.h${cur.mahadashaHouse}`;
        items.push({
          id,
          kind: 'dasha',
          text: capWords(`Sudarshana Lagna Ring H${cur.mahadashaHouse}: ${ev.fromLagna.factors.slice(0, 3).join('; ')}.`, 42),
          evidence: [id],
          tokens: 30,
        });
      }
      if (ev.fromMoon.factors.length > 0) {
        const id = `sudarshana.moon.h${cur.mahadashaHouse}`;
        items.push({
          id,
          kind: 'dasha',
          text: capWords(`Sudarshana Moon Ring H${cur.mahadashaHouse}: ${ev.fromMoon.factors.slice(0, 3).join('; ')}.`, 42),
          evidence: [id],
          tokens: 30,
        });
      }
    } else if (system === 'narayana' || system === 'sudasa' || system === 'drigdasa' || system === 'shoola') {
      const vType = ((varga ?? 'D1').toUpperCase() as VargaType);
      const result =
        system === 'narayana'
          ? computeNarayanaDasa(this.engineSession.natal, vType)
          : system === 'sudasa'
          ? computeSudasa(this.engineSession.natal, this.engineSession.getSpecialLagnas())
          : system === 'drigdasa'
          ? computeDrigdasa(this.engineSession.natal)
          : computeLongevityAndShoola(
              this.engineSession.natal,
              this.engineSession.getArudhaPadas(),
              this.engineSession.getKarakas(),
            ).shoolaDasa;

      const filterFrom = fromIso ?? new Date().toISOString().slice(0, 10);
      const matching = result.periods.filter((p) => p.endIso >= filterFrom && p.startIso <= to);
      const list = matching.length > 0 ? matching.slice(0, 8) : result.periods.slice(0, 8);

      for (const p of list) {
        const id = `${system}.${result.varga.toLowerCase()}.${p.sign}.${p.startIso}`;
        const activeAd = p.antardasas?.find((ad) => ad.endIso >= filterFrom && ad.startIso <= to);
        const adNote = activeAd ? ` | AD ${activeAd.sign} (${activeAd.startIso}..${activeAd.endIso})` : '';
        const extra = p.note ? ` [${p.note}]` : '';
        const text = capWords(
          `${system.toUpperCase()} (${result.varga}, seed ${result.seedSign}) ${p.sign} (${p.years}y): ${p.startIso}..${p.endIso}${adNote}${extra}.`,
          48,
        );
        items.push({ id, kind: 'dasha', text, evidence: [id], tokens: estimateTokens(text) });
        discoveredWindows.push({
          id,
          startUtc: p.startIso.slice(0, 10),
          endUtc: p.endIso.slice(0, 10),
          lord: p.sign,
          level: 1,
          score: 68,
          activatedHouses: [],
          reason: `${system.toUpperCase()} (${result.varga}) ${p.sign}`,
        });
      }
    } else if (system === 'kalachakra') {
      const kc = computeKalachakraDasa(this.engineSession.natal, this.engineSession.getAshtakvarga());
      items.push({
        id: 'kalachakra.overview',
        kind: 'dasha',
        text: capWords(
          `Kalachakra (${kc.group}, Pada ${kc.pada}, Paramayush ${kc.paramayush}y): Deha=${kc.dehaSign} (body), Jeeva=${kc.jeevaSign} (spirit), Birth=${kc.birthDasaSign} (${kc.birthBalanceYears}y bal).`,
          46,
        ),
        evidence: ['kalachakra.overview'],
        tokens: 34,
      });
      const filterFrom = fromIso ?? '1900-01-01';
      const matching = kc.periods.filter((p) => p.endIso >= filterFrom && p.startIso <= to);
      const list = matching.length > 0 ? matching.slice(0, 8) : kc.periods.slice(0, 8);
      for (const p of list) {
        const id = `kalachakra.${p.sign}.${p.startIso}`;
        const savNote = p.savBindus !== undefined ? ` SAV=${p.savBindus}` : '';
        const gatiNote = p.gati ? ` [${p.gati}]` : '';
        const text = capWords(
          `Kalachakra ${p.sign} (${p.years}y${savNote}): ${p.startIso}..${p.endIso}${gatiNote}.`,
          48,
        );
        items.push({ id, kind: 'dasha', text, evidence: [id], tokens: estimateTokens(text) });
        discoveredWindows.push({
          id,
          startUtc: p.startIso.slice(0, 10),
          endUtc: p.endIso.slice(0, 10),
          lord: p.sign,
          level: 1,
          score: 65,
          activatedHouses: [],
          reason: `Kalachakra ${p.sign}${gatiNote}`,
        });
      }
    } else if (system === 'ashtottari') {
      const ash = computeAshtottariDasa(this.engineSession.natal);
      items.push({
        id: 'ashtottari.overview',
        kind: 'dasha',
        text: capWords(
          `Ashtottari (108y): Birth=${ash.birthLord} (${ash.birthBalanceYears}y bal). ${ash.applicabilityNote}.`,
          44,
        ),
        evidence: ['ashtottari.overview'],
        tokens: 30,
      });
      const filterFrom = fromIso ?? new Date().toISOString().slice(0, 10);
      const matching = ash.periods.filter((p) => p.endIso >= filterFrom && p.startIso <= to);
      const list = matching.length > 0 ? matching.slice(0, 6) : ash.periods.slice(0, 6);
      for (const p of list) {
        const id = `ashtottari.${p.lord}.${p.startIso}`;
        const activeAd = p.antardasas.find((ad) => ad.endIso >= filterFrom && ad.startIso <= to);
        const adNote = activeAd ? ` | AD ${activeAd.lord} (${activeAd.startIso}..${activeAd.endIso})` : '';
        const text = capWords(
          `Ashtottari MD ${p.lord} (${p.years}y): ${p.startIso}..${p.endIso}${adNote}.`,
          46,
        );
        items.push({ id, kind: 'dasha', text, evidence: [id], tokens: estimateTokens(text) });
        discoveredWindows.push({
          id,
          startUtc: p.startIso.slice(0, 10),
          endUtc: p.endIso.slice(0, 10),
          lord: p.lord,
          level: 1,
          score: 65,
          activatedHouses: [],
          reason: `Ashtottari MD ${p.lord}`,
        });
      }
    }
    return this.returnWindows(items, discoveredWindows, 24);
  }

  inspect_transits(): ToolResult {
    const tr = this.engineSession?.getTransits();
    if (!tr) return this.read('/transits/now');
    const items: ToolItem[] = [
      {
        id: 'transit.sadesati',
        kind: 'transit',
        text: capWords(
          `Sade Sati active=${tr.sadeSati.isActive} (phase=${tr.sadeSati.phase}, Saturn H${tr.sadeSati.houseFromMoon} from Moon, Ashtama=${tr.sadeSati.isAshtamaShani}, Kantaka=${tr.sadeSati.isKantakaShani}).`,
          42,
        ),
        evidence: ['transit.sadesati'],
        tokens: 20,
      },
    ];
    for (const [p, t] of Object.entries(tr.transits)) {
      const id = `transit.${p}`;
      const lon = t.lon ?? t.signIndex * 30 + 15;
      const degInSign = ((lon % 30) + 30) % 30;
      const thirdPhase = evaluateSignThirdTiming(p as PlanetId, degInSign);
      const text = capWords(
        `Transit ${p} in ${t.sign}: H${t.houseFromLagna} Lagna, H${t.houseFromMoon} Moon, retro=${t.retrograde}, BAV=${t.ashtakvargaBindus} [${thirdPhase}].`,
        46,
      );
      items.push({ id, kind: 'transit', text, evidence: [id], tokens: estimateTokens(text) });
    }

    // Active Latta Kicks (PVR Ch. 26.7)
    const lattas = computeLattaKicks(this.engineSession!.natal, tr);
    for (const l of lattas) {
      items.push({
        id: l.id,
        kind: 'transit',
        text: capWords(l.summary, 46),
        evidence: [l.id],
        tokens: estimateTokens(l.summary),
      });
    }

    // Active Shodhya Pinda Transit Triggers (PVR Ch. 25.6)
    const triggers = computeShodhyaPindaTriggers(
      this.engineSession!.natal,
      this.engineSession!.getAshtakvarga(),
      tr,
    );
    const activeTriggers = triggers.filter((t) => t.activeTransitHits.length > 0);
    for (const st of activeTriggers.slice(0, 4)) {
      const text = capWords(
        `Shodhya Pinda Trigger (${st.domain}, Pinda=${st.shodhyaPinda}): ${st.triggerNakshatra}/${st.triggerSign} — ${st.activeTransitHits.join('; ')}.`,
        46,
      );
      items.push({ id: st.id, kind: 'transit', text, evidence: [st.id], tokens: estimateTokens(text) });
    }

    return this.paginate(items, 16);
  }

  compare_perspectives(houseNumber: number): ToolResult {
    const h = Math.max(1, Math.min(12, Math.round(houseNumber)));
    const items: ToolItem[] = [];

    // 1. From Lagna
    const hLagna = this.ws.getFact(`lord.house${h}`);
    const lagnaOcc = this.ws.factSet.facts
      .filter((f) => f.type === 'placement' && f.houseFrom.lagna === h)
      .map((f) => `${f.subject}(${f.args.sign})`);
    items.push({
      id: `perspective.lagna.h${h}`,
      kind: 'perspective',
      text: capWords(
        `From Lagna H${h} (${hLagna?.args.sign ?? '?'}): lord ${hLagna?.value ?? '?'} in H${hLagna?.args.placedHouseLagna ?? '?'}; occupants: ${lagnaOcc.join(', ') || 'none'}.`,
        42,
      ),
      evidence: hLagna ? [hLagna.id] : [],
      tokens: 24,
    });

    // 2. From Chandra (Moon)
    const moonOcc = this.ws.factSet.facts
      .filter((f) => f.type === 'placement' && f.houseFrom.moon === h)
      .map((f) => `${f.subject}(${f.args.sign})`);
    const moonPl = this.ws.getFact('placement.moon');
    const moonSignIdx = Number(moonPl?.args.signIndex ?? 0);
    const chandraSignIdx = (moonSignIdx + h - 1) % 12;
    const chandraLord = SIGN_LORDS[chandraSignIdx]!;
    const chandraLordPl = this.ws.getFact(`placement.${chandraLord}`);
    items.push({
      id: `perspective.moon.h${h}`,
      kind: 'perspective',
      text: capWords(
        `From Moon H${h} (${SIGN_IDS[chandraSignIdx]}): lord ${chandraLord} in H${chandraLordPl?.args.houseFromMoon ?? '?'} from Moon; occupants: ${moonOcc.join(', ') || 'none'}.`,
        42,
      ),
      evidence: ['placement.moon', `placement.${chandraLord}`],
      tokens: 24,
    });

    // 3. From Surya (Sun)
    const sunPl = this.ws.getFact('placement.sun');
    const sunSignIdx = Number(sunPl?.args.signIndex ?? 0);
    const suryaSignIdx = (sunSignIdx + h - 1) % 12;
    const suryaLord = SIGN_LORDS[suryaSignIdx]!;
    items.push({
      id: `perspective.sun.h${h}`,
      kind: 'perspective',
      text: capWords(
        `From Sun H${h} (${SIGN_IDS[suryaSignIdx]}): lord ${suryaLord} sits in ${this.ws.getFact(`placement.${suryaLord}`)?.args.sign ?? '?'}.`,
        42,
      ),
      evidence: ['placement.sun', `placement.${suryaLord}`],
      tokens: 18,
    });

    // 4. From Arudha Lagna (AL — Maya / Public Perception Plane)
    const arudhas = this.engineSession ? this.engineSession.getArudhaPadas() : [];
    const alPada = arudhas.find((a) => a.code === 'AL');
    if (alPada) {
      const alSignIdx = SIGN_IDS.indexOf(alPada.sign.toLowerCase() as any);
      if (alSignIdx >= 0) {
        const targetAlSignIdx = (alSignIdx + h - 1) % 12;
        const targetAlLord = SIGN_LORDS[targetAlSignIdx]!;
        const alOcc = this.ws.factSet.facts
          .filter((f) => f.type === 'placement' && Number(f.args.signIndex) === targetAlSignIdx)
          .map((f) => `${f.subject}(${f.args.sign})`);
        items.push({
          id: `perspective.al.h${h}`,
          kind: 'perspective',
          text: capWords(
            `From AL (Perception/Maya) H${h} (${SIGN_IDS[targetAlSignIdx]}): lord ${targetAlLord}; occupants: ${alOcc.join(', ') || 'none'}.`,
            42,
          ),
          evidence: ['arudha.al', `perspective.al.h${h}`],
          tokens: 24,
        });
      }
    }

    // 5. From Paaka Lagna (Sign of Lagna Lord — Physical Delivery Plane)
    const lagnaLord = this.ws.getFact('lord.house1');
    const lagnaLordName = lagnaLord ? String(lagnaLord.value).toLowerCase() : null;
    const lagnaLordPl = lagnaLordName ? this.ws.getFact(`placement.${lagnaLordName}`) : null;
    if (lagnaLordPl) {
      const paakaBaseIdx = Number(lagnaLordPl.args.signIndex ?? 0);
      const targetPaakaIdx = (paakaBaseIdx + h - 1) % 12;
      const paakaOcc = this.ws.factSet.facts
        .filter((f) => f.type === 'placement' && Number(f.args.signIndex) === targetPaakaIdx)
        .map((f) => f.subject);
      items.push({
        id: `perspective.paaka.h${h}`,
        kind: 'perspective',
        text: capWords(
          `From Paaka Lagna (${lagnaLordPl.args.sign}, Lagna lord ${lagnaLordName}) H${h} (${SIGN_IDS[targetPaakaIdx]}): occupants: ${paakaOcc.join(', ') || 'none'}.`,
          42,
        ),
        evidence: [lagnaLordPl.id, `perspective.paaka.h${h}`],
        tokens: 24,
      });
    }

    // 6. Karakamsa (Atmakaraka in D9)
    if (this.engineSession) {
      const ak = this.engineSession.getKarakas()[0];
      if (ak) {
        const d9 = this.engineSession.getVargaChart('D9');
        const akD9 = d9.placements.find((p) => p.planet === ak.graha.toLowerCase());
        items.push({
          id: 'perspective.karakamsa',
          kind: 'perspective',
          text: capWords(
            `Karakamsa: Atmakaraka ${ak.graha} occupies ${akD9?.sign ?? '?'} in D9 (H${akD9?.house ?? '?'} in D9).`,
            42,
          ),
          evidence: ['perspective.karakamsa'],
          tokens: 18,
        });
      }
    }

    return this.paginate(items, 8);
  }

  trace_dispositor_chain(planetOrHouse: string): ToolResult {
    const items: ToolItem[] = [];
    let currentPlanet: PlanetId | null = null;
    const clean = planetOrHouse.toLowerCase().trim();

    if (/^(house)?\d+$/.test(clean)) {
      const h = Number(clean.replace('house', ''));
      const lord = this.ws.getFact(`lord.house${h}`);
      if (lord) {
        currentPlanet = String(lord.value) as PlanetId;
        items.push({
          id: lord.id,
          kind: 'dispositor',
          text: capWords(`Start H${h} (${lord.args.sign}) -> ruled by ${currentPlanet}.`, 42),
          evidence: [lord.id],
          tokens: 14,
        });
      }
    } else if ((PLANET_IDS as readonly string[]).includes(clean)) {
      currentPlanet = clean as PlanetId;
    }

    const visited = new Set<string>();
    while (currentPlanet && !visited.has(currentPlanet)) {
      visited.add(currentPlanet);
      const pl = this.ws.getFact(`placement.${currentPlanet}`);
      const dig = this.ws.getFact(`dignity.${currentPlanet}`);
      if (!pl) break;
      const signIdx = Number(pl.args.signIndex ?? 0);
      const dispositor = SIGN_LORDS[signIdx]!;
      const text = capWords(
        `${currentPlanet} in H${pl.args.house} (${pl.args.sign}, ${dig?.value ?? 'neutral'}) -> dispositor is ${dispositor}${dispositor === currentPlanet ? ' [own sign / final dispositor]' : ''}.`,
        42,
      );
      items.push({ id: pl.id, kind: 'dispositor', text, evidence: [pl.id], tokens: estimateTokens(text) });
      if (dispositor === currentPlanet) break;
      currentPlanet = dispositor;
    }

    return this.paginate(items, 10);
  }

  inspect_panchang(): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const p = this.engineSession.getPanchang();
    const moonNak = this.ws.getFact('nakshatra.moon');
    const items: ToolItem[] = [
      {
        id: 'panchang.tithi_vara',
        kind: 'panchang',
        text: capWords(
          `Birth Panchang: Vara=${p.wara.name} (lord ${p.wara.lord}), Tithi=${p.tithi.paksha} ${p.tithi.name} (#${p.tithi.index}, ${(p.tithi.elapsedFraction * 100).toFixed(0)}% elapsed).`,
          42,
        ),
        evidence: ['panchang.tithi_vara'],
        tokens: 24,
      },
      {
        id: 'panchang.yoga_karana',
        kind: 'panchang',
        text: capWords(
          `Birth Yoga=${p.yoga.name} (#${p.yoga.index}), Karana=${p.karana.name}${p.karana.isVishtiBhadra ? ' (Vishti Bhadra)' : ''}, Moon Nakshatra=${moonNak?.value ?? '?'} Pada ${moonNak?.args.pada ?? '?'}.`,
          42,
        ),
        evidence: ['panchang.yoga_karana'],
        tokens: 24,
      },
    ];
    return this.paginate(items, 8);
  }

  inspect_bhavas(house?: number): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const dossiers = this.engineSession.getBhavaAnalysis();
    const list = house ? dossiers.filter((d) => d.houseNumber === house) : dossiers;
    const items: ToolItem[] = list.map((d) => {
      const id = `bhava.dossier.h${d.houseNumber}`;
      const occ = d.natalOccupants.map((o) => o.graha).join(',') || 'none';
      const asp = d.aspectingPlanets.map((a) => a.graha).join(',') || 'none';
      const text = capWords(
        `H${d.houseNumber} ${d.sanskritName} (${d.signName}, ${d.strengthRating}): Lord ${d.lord} in H${d.lordHouse}; SAV=${d.savBindus}; Occupants=[${occ}]; Aspects=[${asp}]. ${d.reading}`,
        42,
      );
      return { id, kind: 'bhava', text, evidence: [id], tokens: estimateTokens(text) };
    });
    return this.paginate(items, 12);
  }

  async inspect_varshaphal(
    year?: number,
    mode: 'annual' | 'monthly' | '60hr' = 'annual',
    targetDate?: string,
    varshaNarayanaVarga?: string,
    school: 'both' | 'pvr' | 'neelakantha' = 'both',
  ): Promise<ToolResult> {
    if (!this.engineSession) return this.paginate([], 8);

    // Monthly (Maasa Pravesh, 30° Sun) or 60-Hour (Shashti-Hora, 2°30' Sun) Tajaka entry charts
    if (mode === 'monthly' || mode === '60hr') {
      const dateStr = targetDate ?? `${year ?? new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
      const entry = await this.engineSession.getTajakaEntryChart(mode, dateStr);
      const ext = computeTajakaEntryAnalysis(entry);
      const pvbSummary = Object.values(ext.pvb)
        .sort((a, b) => b.pvb - a.pvb)
        .map((x) => `${x.planet}=${x.pvb}(${x.band},DVB ${x.dvb >= 0 ? '+' : ''}${x.dvb})`)
        .join(', ');
      const prefix = `tajaka.${mode}.${entry.targetDateIso}`;
      const items: ToolItem[] = [
        {
          id: `${prefix}.overview`,
          kind: 'varshaphal',
          text: capWords(
            `${entry.label}: Entry ${entry.entryLocal.slice(0, 16)} -> ${entry.endLocal.slice(0, 16)} (${entry.durationDays}d), Lagna=${entry.entryLagnaSign}, Muntha=${entry.munthaSign} (H${entry.munthaHouseInChart}, lord ${entry.munthaLord}), PVB Period Lord=${ext.pvbPeriodLord.lord} (${ext.pvbPeriodLord.reason}).`,
            56,
          ),
          evidence: [`${prefix}.overview`],
          tokens: 40,
        },
        {
          id: `${prefix}.pvb`,
          kind: 'varshaphal',
          text: capWords(`Tajaka ${mode} PVB & DVB (D1..D12): ${pvbSummary}.`, 56),
          evidence: [`${prefix}.pvb`],
          tokens: 38,
        },
        ...ext.yogas.slice(0, 5).map((ty) => {
          const id = `${prefix}.${ty.id}`;
          const text = capWords(ty.summary, 46);
          return { id, kind: 'varshaphal', text, evidence: [id], tokens: estimateTokens(text) };
        }),
        ...ext.sahamConfirmations.slice(0, 3).map((sc) => {
          const id = `${prefix}.saham_confirm.${sc.sahamId}`;
          const text = capWords(sc.summary, 46);
          return { id, kind: 'saham', text, evidence: [id], tokens: estimateTokens(text) };
        }),
        {
          id: `${prefix}.patyayini`,
          kind: 'varshaphal',
          text: capWords(
            `${mode} Patyayini Dasa (${entry.durationDays}d): ${ext.patyayini.map((p) => `${p.planet}(${p.days}d: ${p.startIso}..${p.endIso})`).join(', ')}.`,
            58,
          ),
          evidence: [`${prefix}.patyayini`],
          tokens: 42,
        },
      ];
      this.seedScannedWindows([
        {
          id: `${prefix}.overview`,
          startUtc: entry.entryLocal.slice(0, 10),
          endUtc: entry.endLocal.slice(0, 10),
          lord: ext.pvbPeriodLord.lord,
          level: 2,
          score: 72,
          activatedHouses: [entry.munthaHouseInChart],
          reason: `${entry.label} (${ext.pvbPeriodLord.lord})`,
        },
        ...ext.patyayini.map((p) => ({
          id: `${prefix}.patyayini.${p.planet}.${p.startIso.slice(0, 10)}`,
          startUtc: p.startIso.slice(0, 10),
          endUtc: p.endIso.slice(0, 10),
          lord: p.planet,
          level: 3,
          score: 68,
          activatedHouses: [entry.munthaHouseInChart],
          reason: `${mode} Patyayini ${p.planet}`,
        })),
      ]);
      return this.paginate(items, 14);
    }

    // Annual Solar Return (Varsha Pravesh) — integrates both PVR (R-15) and Neelakantha/Mehta (R-20)
    const y = year ?? new Date().getFullYear();
    const v = await this.engineSession.getVarshaphal(y);
    const reqVarga = (varshaNarayanaVarga ?? 'D1').toUpperCase();
    const vnVarga: VargaType = (VARGA_TYPES as readonly string[]).includes(reqVarga)
      ? (reqVarga as VargaType)
      : 'D1';
    const ext = computeTajakaExtended(this.engineSession.natal, v, vnVarga);
    const adv = computeAdvancedTajakaAudit(
      this.engineSession.natal,
      v,
      ext.pvb,
      ext.pvbVarsheshwara.lord,
      ext.yogas,
    );

    const pvbPvrSummary = Object.values(ext.pvb)
      .sort((a, b) => b.pvb - a.pvb)
      .map((x) => `${x.planet}=${x.pvb}(DVB ${x.dvb >= 0 ? '+' : ''}${x.dvb})`)
      .join(', ');
    const pvbNeelSummary = Object.values(adv.neelakanthaPvb)
      .sort((a, b) => b.vishwaBala - a.vishwaBala)
      .map((x) => `${x.planet}=${x.vishwaBala}(${x.band})`)
      .join(', ');

    const varsheshwaraLine =
      school === 'pvr'
        ? `PVR Varsheshwara=${ext.pvbVarsheshwara.lord} (${ext.pvbVarsheshwara.reason})`
        : school === 'neelakantha'
        ? `Neelakantha Varsheshwara=${adv.neelakanthaVarsheshwara.lord} (${adv.neelakanthaVarsheshwara.reason})`
        : adv.dualSchoolComparison.summary;

    const pvbLine =
      school === 'pvr'
        ? `PVR PVB & D1..D12 DVB: ${pvbPvrSummary}.`
        : school === 'neelakantha'
        ? `Neelakantha 4-Tier PVB (Aspect-based + Seq Drekkana): ${pvbNeelSummary}.`
        : `Dual-School PVB -> PVR(3-tier+DVB): [${pvbPvrSummary}] | Neelakantha(4-tier): [${pvbNeelSummary}]. (Note: Sun PVB is static year-to-year; prioritize other 6 planets.)`;

    const deliverySummary = adv.deliveryGate.length
      ? adv.deliveryGate.map((d) => `${d.planet}:${d.status}(${d.via})`).join('; ')
      : 'No direct Ithasala/Eesarpha delivery gates with Year/Lagna lord.';

    const items: ToolItem[] = [
      {
        id: `varshaphal.${y}.overview`,
        kind: 'varshaphal',
        text: capWords(
          `Varshaphal ${y} (Age ${v.completedAge}, Running Yr ${adv.triPataki.runningYear}): Solar Return ${v.varshaPraveshLocal.slice(0, 16)}, Varsha Lagna=${v.varshaLagnaSign}, Muntha=${v.munthaSign} (H${v.munthaHouseInVarsha}, lord ${v.munthaLord}), VaraPati=${v.varaPati}. ${varsheshwaraLine}`,
          68,
        ),
        evidence: [`varshaphal.${y}.overview`],
        tokens: 48,
      },
      {
        id: `varshaphal.${y}.pvb`,
        kind: 'varshaphal',
        text: capWords(pvbLine, 70),
        evidence: [`varshaphal.${y}.pvb`],
        tokens: 48,
      },
      // R-20 Tri-Pataki Chakra (3x3 Flag Grid Vedha on Annual Lagna & Moon)
      {
        id: `varshaphal.${y}.tri_pataki`,
        kind: 'varshaphal',
        text: capWords(adv.triPataki.summary, 60),
        evidence: [`varshaphal.${y}.tri_pataki`],
        tokens: 42,
      },
      // R-20 Dwi-Janma Year, Muntha Rahu-Axis/Half-Year & Table 20C Patyayini Lagna Drekkana
      {
        id: `varshaphal.${y}.dwi_janma_muntha`,
        kind: 'varshaphal',
        text: capWords(
          `${adv.dwiJanma.summary} ${adv.munthaAdvanced.rahuAxisStatus} ${adv.munthaAdvanced.halfYearBias} ${adv.patyayiniLagnaDrekkana.verdict}${adv.munthaAdvanced.fatalMuntheshWarning ? ` ${adv.munthaAdvanced.fatalMuntheshWarning}` : ''}`,
          72,
        ),
        evidence: [`varshaphal.${y}.dwi_janma_muntha`],
        tokens: 52,
      },
      // R-20 Table 20D Crisis Flags & Neutralization Antidotes + Neelakanthi Delivery Gate
      {
        id: `varshaphal.${y}.crisis_antidotes_delivery`,
        kind: 'varshaphal',
        text: capWords(
          `Annual Crisis Flags: ${adv.crisisFlags.join(' | ') || 'None triggered'}. Antidotes: ${adv.antidotes.join(' | ') || 'Standard natal support'}. Delivery Gate: ${deliverySummary}`,
          72,
        ),
        evidence: [`varshaphal.${y}.crisis_antidotes_delivery`],
        tokens: 52,
      },
      // R-20 Table 20E House & K.N. Rao Ch. XV Political Signals
      ...(adv.annualHouseAndPoliticalSignals.length
        ? [
            {
              id: `varshaphal.${y}.house_political_signals`,
              kind: 'varshaphal' as const,
              text: capWords(`Annual House & Political Signals: ${adv.annualHouseAndPoliticalSignals.slice(0, 5).join(' | ')}`, 68),
              evidence: [`varshaphal.${y}.house_political_signals`],
              tokens: 48,
            },
          ]
        : []),
      // R-20 Saham Priority, Common Lordship & Malefic Saham Inversion Audit
      {
        id: `varshaphal.${y}.saham_audit`,
        kind: 'saham',
        text: capWords(
          `Saham Audit: ${adv.sahamAudit.punyaBaseline}. Common Birth+Annual Lords=[${adv.sahamAudit.commonLordshipSahams.join(', ') || 'none'}]. Strong Fructifying=[${adv.sahamAudit.fructifyingSahams.slice(0, 5).join(', ') || 'none'}].${adv.sahamAudit.maleficSahamWarnings.length ? ` Malefic Warnings: ${adv.sahamAudit.maleficSahamWarnings.join(' | ')}` : ''}`,
          68,
        ),
        evidence: [`varshaphal.${y}.saham_audit`],
        tokens: 48,
      },
      // Varsha Narayana Dasa (all 12 signs across full 365-day solar year — PVR Ch. 30.4)
      {
        id: `varshaphal.${y}.varsha_narayana.${vnVarga.toLowerCase()}`,
        kind: 'varshaphal',
        text: capWords(
          `Varsha Narayana Dasa ${y} (${vnVarga}, Muntha=${ext.varshaNarayana.munthaSign}, seed=${ext.varshaNarayana.seedSign}): ${ext.varshaNarayana.periods.map((p) => `${p.sign}(${p.days}d:${p.startIso}..${p.endIso})`).join(', ')}.`,
          110,
        ),
        evidence: [`varshaphal.${y}.varsha_narayana.${vnVarga.toLowerCase()}`],
        tokens: 68,
      },
      // Annual Yogini Dasa (full 360-day cycle — R-20 Sec. 2.5)
      {
        id: `varshaphal.${y}.annual_yogini`,
        kind: 'varshaphal',
        text: capWords(
          `Annual Yogini Dasa ${y}: ${adv.annualYogini.map((p) => `${p.yogini}/${p.lord}(${p.startIso}..${p.endIso})`).join(', ')}.`,
          110,
        ),
        evidence: [`varshaphal.${y}.annual_yogini`],
        tokens: 58,
      },
      // Patyayini Annual Dasa windows (full year)
      {
        id: `varshaphal.${y}.patyayini`,
        kind: 'varshaphal',
        text: capWords(
          `Patyayini Dasa ${y}: ${ext.patyayini.map((p) => `${p.planet}(${p.startIso}..${p.endIso})`).join(', ')}.`,
          110,
        ),
        evidence: [`varshaphal.${y}.patyayini`],
        tokens: 54,
      },
      // Mudda Annual Dasa windows (all 9 planets across the full 365-day solar year)
      {
        id: `varshaphal.${y}.mudda`,
        kind: 'varshaphal',
        text: capWords(
          `Mudda Dasa ${y}: ${ext.mudda.map((m) => `${m.lord}(${m.startIso}..${m.endIso})`).join(', ')}.`,
          110,
        ),
        evidence: [`varshaphal.${y}.mudda`],
        tokens: 54,
      },
      // Tajaka Ithasala / Kamboola / Manahoo + R-20 Graded Kamboola / Rashi-Anta / Duphalikuttha / Khallasar
      ...ext.yogas.slice(0, 4).map((ty) => {
        const id = `varshaphal.${y}.${ty.id}`;
        const text = capWords(ty.summary, 46);
        return { id, kind: 'varshaphal', text, evidence: [id], tokens: estimateTokens(text) };
      }),
      ...adv.r20Yogas.slice(0, 3).map((ry) => {
        const id = `varshaphal.${y}.${ry.id}`;
        const text = capWords(ry.summary, 46);
        return { id, kind: 'varshaphal', text, evidence: [id], tokens: estimateTokens(text) };
      }),
      // Lagna-Lord <-> Saham-Lord Ithasala confirmations
      ...ext.sahamConfirmations.slice(0, 3).map((sc) => {
        const id = `varshaphal.${y}.saham_confirm.${sc.sahamId}`;
        const text = capWords(sc.summary, 46);
        return { id, kind: 'saham', text, evidence: [id], tokens: estimateTokens(text) };
      }),
      ...(v.sahamsList ?? []).slice(0, 4).map((s) => {
        const id = `varshaphal.${y}.saham.${s.id}`;
        const text = capWords(
          `Varshaphal ${y} Saham ${s.name} (${s.sanskritName}) at ${s.formatted} in H${s.houseFromLagna}: Lord ${s.lord.toUpperCase()} (HB ${s.lordHarshaBala ?? 0}/20, ${s.fructification} fructification).`,
          42,
        );
        return { id, kind: 'saham', text, evidence: [id], tokens: estimateTokens(text) };
      }),
    ];
    this.seedScannedWindows([
      ...ext.patyayini.map((p) => ({
        id: `varshaphal.${y}.patyayini.${p.planet}.${p.startIso.slice(0, 10)}`,
        startUtc: p.startIso.slice(0, 10),
        endUtc: p.endIso.slice(0, 10),
        lord: p.planet,
        level: 2,
        score: 70,
        activatedHouses: [v.munthaHouseInVarsha],
        reason: `Varshaphal ${y} Patyayini ${p.planet}`,
      })),
      ...ext.mudda.map((m) => ({
        id: `varshaphal.${y}.mudda.${m.lord}.${m.startIso.slice(0, 10)}`,
        startUtc: m.startIso.slice(0, 10),
        endUtc: m.endIso.slice(0, 10),
        lord: m.lord,
        level: 2,
        score: 68,
        activatedHouses: [v.munthaHouseInVarsha],
        reason: `Varshaphal ${y} Mudda ${m.lord}`,
      })),
    ]);
    return this.paginate(items, 24);
  }

  inspect_ashtakoota(partnerMoonSignIndex: number, partnerMoonNakshatraIndex: number): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const res = this.engineSession.getAshtakoota(partnerMoonSignIndex, partnerMoonNakshatraIndex);
    const items: ToolItem[] = [
      {
        id: 'ashtakoota.summary',
        kind: 'ashtakoota',
        text: capWords(
          `Ashtakoota Gun Milan: ${res.totalPoints}/${res.maxPoints} (${res.verdict}). ${res.kootas.map((k) => `${k.name}=${k.points}/${k.maxPoints}`).join(', ')}.`,
          42,
        ),
        evidence: ['ashtakoota.summary'],
        tokens: 30,
      },
    ];
    return this.paginate(items, 8);
  }

  async inspect_muhurta(dateIso?: string): Promise<ToolResult> {
    if (!this.engineSession) return this.paginate([], 8);
    const targetDate = (dateIso ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
    const day = await this.engineSession.getMuhurta(targetDate);
    const ghatak = this.engineSession.getGhatak().ghatak;

    const ghatakWarnings: string[] = [];
    if (day.panchang.wara.name.toLowerCase() === ghatak.badDay.toLowerCase()) {
      ghatakWarnings.push(`Ghatak Weekday (${ghatak.badDay})`);
    }
    if (day.panchang.tithi.name.toLowerCase().includes(ghatak.badTithi.toLowerCase())) {
      ghatakWarnings.push(`Ghatak Tithi (${ghatak.badTithi})`);
    }

    const now = new Date();
    const zone = day.tzId ?? this.engineSession.natal.time.tzId;
    const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(now);
    const firstHour = targetDate === localDate
      ? Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(now)) : 0;
    const activities = Object.entries(day.activitySlots ?? {}).flatMap(([task, slots]) => {
      const first = slots.find(slot => slot.hour >= firstHour);
      if (!first) return [];
      const label = String(first.hour).padStart(2, '0') + ':00–' + String(first.hour + 1).padStart(2, '0') + ':00';
      return [task + ' ' + label + ' (' + first.ruler + ')'];
    });
    const rahuStr = day.inauspicious?.rahuKalam
      ? `${day.inauspicious.rahuKalam.startFormatted}–${day.inauspicious.rahuKalam.endFormatted}`
      : `${day.rahuKalam.start}–${day.rahuKalam.end}`;
    const abhijitStr = day.inauspicious?.abhijitMuhurta
      ? `${day.inauspicious.abhijitMuhurta.startFormatted}–${day.inauspicious.abhijitMuhurta.endFormatted}`
      : 'midday';

    const items: ToolItem[] = [
      {
        id: `muhurta.${targetDate}.overview`,
        kind: 'muhurta',
        text: capWords(
          `Muhurta ${targetDate}: Overall=${day.dayBandLabel} (score ${day.wakingMeanScore.toFixed(1)}), Vara=${day.panchang.wara.name}, Tithi=${day.panchang.tithi.paksha} ${day.panchang.tithi.name}, Yoga=${day.panchang.yoga.name}, Karana=${day.panchang.karana.name}.`,
          42,
        ),
        evidence: [`muhurta.${targetDate}.overview`],
        tokens: 28,
      },
      {
        id: `muhurta.${targetDate}.windows`,
        kind: 'muhurta',
        text: capWords(
          `Windows ${targetDate}: Abhijit=${abhijitStr}, RahuKalam=${rahuStr}. Flowing=${day.flowingWindows.map((w) => `${w.startHour}-${w.endHour}`).join(', ') || 'none'}${ghatakWarnings.length > 0 ? `. Caution: ${ghatakWarnings.join(', ')}` : '. No Ghatak day/tithi conflict.'}`,
          42,
        ),
        evidence: [`muhurta.${targetDate}.windows`],
        tokens: 30,
      },
    ];
    if (activities.length) {
      const id = 'muhurta.' + targetDate + '.tasks';
      const text = 'Suggested local hours in ' + day.tzId + ' on ' + targetDate + ' — ' + activities.join(', ');
      items.push({ id, kind: 'muhurta', text, evidence: [id], tokens: estimateTokens(text) });
    }
    this.seedScannedWindows([
      {
        id: `muhurta.${targetDate}.windows`,
        startUtc: targetDate,
        endUtc: targetDate,
        lord: day.panchang.wara.name,
        level: 3,
        score: Math.round(day.wakingMeanScore),
        activatedHouses: [],
        reason: `Muhurta ${targetDate} (${day.dayBandLabel})`,
      },
    ]);
    return this.paginate(items, 8);
  }

  inspect_journal_insights(limit: number = 8): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const entries = this.engineSession.getJournalEntries();
    if (entries.length === 0) {
      return this.paginate(
        [
          {
            id: 'journal.empty',
            kind: 'journal',
            text: 'No personal journal entries logged yet.',
            tokens: 8,
          },
        ],
        4,
      );
    }

    const avgEnergy = (entries.reduce((s, e) => s + e.energy, 0) / entries.length).toFixed(1);
    const avgFocus = (entries.reduce((s, e) => s + e.focus, 0) / entries.length).toFixed(1);
    const avgMood = (entries.reduce((s, e) => s + e.mood, 0) / entries.length).toFixed(1);

    const items: ToolItem[] = [
      {
        id: 'journal.calibration.summary',
        kind: 'journal',
        text: capWords(
          `Personal Journal Summary (${entries.length} logs): avg Energy=${avgEnergy}/5, Focus=${avgFocus}/5, Mood=${avgMood}/5.`,
          42,
        ),
        evidence: ['journal.calibration.summary'],
        tokens: 20,
      },
    ];

    // Statistical bootstrap calibration when >= 3 entries are available
    if (entries.length >= 3) {
      const moonSignIdx = this.engineSession.natal.grahas.moon.signIndex;
      const moonNakIdx = this.engineSession.natal.grahas.moon.nakshatraIndex;
      const av = this.engineSession.getAshtakvarga();
      const NAK_NAMES_27 = [
        'ashwini', 'bharani', 'krittika', 'rohini', 'mrigashira', 'ardra', 'punarvasu', 'pushya', 'ashlesha',
        'magha', 'purvaphalguni', 'uttaraphalguni', 'hasta', 'chitra', 'swati', 'vishakha', 'anuradha', 'jyeshtha',
        'mula', 'purvaashadha', 'uttaraashadha', 'shravana', 'dhanishta', 'shatabhisha', 'purvabhadrapada', 'uttarabhadrapada', 'revati',
      ];
      const TARA_NAMES = ['janma', 'sampat', 'vipat', 'kshema', 'pratyari', 'sadhana', 'naidhana', 'mitra', 'parama_mitra'] as const;

      const subjectiveLogs: SubjectiveLog[] = entries.map((e) => {
        const sLower = (e.skySnapshot?.moonSign ?? '').toLowerCase();
        const sIdx = SIGN_IDS.findIndex((s) => s === sLower);
        const chandraBalaHouse = sIdx >= 0 ? houseFromSign(sIdx, moonSignIdx) : undefined;
        const savBindus = sIdx >= 0 ? av.sarva[sIdx] : undefined;
        const nClean = (e.skySnapshot?.moonNakshatra ?? '').toLowerCase().replace(/[^a-z]/g, '');
        const nIdx = nClean ? NAK_NAMES_27.findIndex((n) => n === nClean || n.startsWith(nClean)) : -1;
        const taraBalaCategory =
          nIdx >= 0 ? TARA_NAMES[((nIdx - moonNakIdx + 27) % 27) % 9] : undefined;

        const rawBand = (e.skySnapshot?.band ?? '').toLowerCase();
        const band: SubjectiveLog['snapshot']['band'] =
          rawBand === 'flowing' || rawBand === 'go_gently' ? rawBand : 'steady';

        return {
          mood: e.mood,
          energy: e.energy,
          atUtc: e.entryDate,
          snapshot: {
            score: e.skySnapshot?.score ?? 0,
            band,
            horaRuler: e.skySnapshot?.horaRuler ?? '',
            moonSign: e.skySnapshot?.moonSign ?? '',
            moonNakshatra: e.skySnapshot?.moonNakshatra ?? '',
            dasha: '',
            chandraBalaHouse,
            taraBalaCategory,
            savBindus,
          },
        };
      });

      const cal = runCalibrationAnalysis(subjectiveLogs);
      const ranked = cal.results
        .filter((r) => r.sampleCount >= 2)
        .sort((a, b) => {
          const sigA = a.isMoodSignificant || a.isEnergySignificant ? 1 : 0;
          const sigB = b.isMoodSignificant || b.isEnergySignificant ? 1 : 0;
          if (sigA !== sigB) return sigB - sigA;
          return Math.abs(b.deltaMoodMean) + Math.abs(b.deltaEnergyMean) - (Math.abs(a.deltaMoodMean) + Math.abs(a.deltaEnergyMean));
        })
        .slice(0, 4);

      for (const r of ranked) {
        const id = `journal.calibration.${r.conditionId}`;
        items.push({
          id,
          kind: 'journal',
          text: capWords(
            `Calibrated pattern [${r.conditionName}, n=${r.sampleCount}]: Mood ${r.deltaMoodMean >= 0 ? '+' : ''}${r.deltaMoodMean.toFixed(2)} (baseline ${cal.baselineMoodMean.toFixed(2)}), Energy ${r.deltaEnergyMean >= 0 ? '+' : ''}${r.deltaEnergyMean.toFixed(2)}${r.isMoodSignificant || r.isEnergySignificant ? ' [95% CI significant]' : ''}.`,
            54,
          ),
          evidence: [id],
          tokens: 38,
        });
      }
    }

    items.push(
      ...entries.slice(0, Math.min(10, limit)).map((e) => {
        const id = `journal.entry.${e.id}`;
        const sky = e.skySnapshot
          ? ` [Sky: ${e.skySnapshot.band ?? ''} ${e.skySnapshot.moonSign ?? ''} Hora=${e.skySnapshot.horaRuler ?? ''}]`
          : '';
        const text = capWords(
          `${e.entryDate} (E:${e.energy} F:${e.focus} M:${e.mood})${sky}: "${e.note}"`,
          42,
        );
        return { id, kind: 'journal' as const, text, evidence: [id], tokens: estimateTokens(text) };
      }),
    );
    return this.paginate(items, 12);
  }

  private getLagnaSignIndex(): number {
    if (this.engineSession?.natal.lagna) return this.engineSession.natal.lagna.signIndex;
    const h1 = this.ws.getFact('lord.house1');
    const idx = SIGN_IDS.indexOf(String(h1?.args.sign ?? 'aries').toLowerCase() as any);
    return idx >= 0 ? idx : 0;
  }

  /**
   * Inspects Lagna-specific Functional Nature (Yogakaraka / FB / FN / FM — PVR Table 30),
   * Baadhaka Sthaana & Lord (Table 31), Yogada links (Lagna + HL/GL), Parivartana exchanges,
   * and Varga cusp / birthtime sensitivity (Ch. 32).
   */
  inspect_functional_roles(planet?: string): ToolResult {
    const lagnaSignIdx = this.getLagnaSignIndex();
    const lagnaSign = SIGN_IDS[lagnaSignIdx]!;
    const roles = getFunctionalRolesForLagna(lagnaSignIdx, this.engineSession?.isWaxingMoon);
    const badhaka = getBadhakaInfo(lagnaSignIdx);
    const items: ToolItem[] = [];
    const filterP = planet?.toLowerCase().trim();

    if (filterP) {
      const found = roles.find((r) => r.planet === filterP);
      if (found) {
        const id = `func.role.${found.planet}`;
        const flags = [
          found.isMaraka ? 'Maraka' : null,
          found.isBadhaka ? 'Baadhaka' : null,
        ].filter(Boolean);
        const text = capWords(
          `${found.planet} for ${lagnaSign} Lagna: ${found.role} (owns H${found.ownedHouses.join(', H') || 'none'})${flags.length ? ` [${flags.join(', ')}]` : ''}.`,
          42,
        );
        items.push({ id, kind: 'functional_role', text, evidence: [id], tokens: estimateTokens(text) });
      }
    } else {
      const yk = roles.filter((r) => r.role === 'yogakaraka').map((r) => r.planet);
      const fb = roles.filter((r) => r.role === 'functional_benefic').map((r) => r.planet);
      const fn = roles.filter((r) => r.role === 'functional_neutral').map((r) => r.planet);
      const fm = roles.filter((r) => r.role === 'functional_malefic').map((r) => r.planet);
      const marakas = roles.filter((r) => r.isMaraka).map((r) => r.planet);

      items.push({
        id: 'func.summary',
        kind: 'functional_role',
        text: capWords(
          `${lagnaSign} Lagna roles: Yogakaraka=[${yk.join(',') || 'none'}], Benefics=[${fb.join(',')}], Neutrals=[${fn.join(',')}], Malefics=[${fm.join(',')}], Marakas=[${marakas.join(',')}].`,
          42,
        ),
        evidence: ['func.summary'],
        tokens: 34,
      });

      items.push({
        id: 'func.badhaka',
        kind: 'functional_role',
        text: capWords(
          `Baadhaka (${badhaka.modality} Lagna): H${badhaka.badhakaHouse} (${badhaka.badhakaSign}), lord ${badhaka.badhakaLord}${badhaka.coLord ? ` (co-lord ${badhaka.coLord})` : ''}.`,
          42,
        ),
        evidence: ['func.badhaka'],
        tokens: 24,
      });

      const exchanges = detectParivartanaExchanges(this.ws);
      for (const ex of exchanges) {
        const id = `func.parivartana.${ex.planetA}.${ex.planetB}`;
        const text = capWords(
          `Parivartana (${ex.category}): ${ex.planetA} (H${ex.houseA}) <-> ${ex.planetB} (H${ex.houseB}). ${ex.meaning}.`,
          42,
        );
        items.push({ id, kind: 'functional_role', text, evidence: [id], tokens: estimateTokens(text) });
      }

      if (this.engineSession) {
        const yogadas = detectYogadas(this.ws, this.engineSession.getSpecialLagnas());
        for (const y of yogadas.slice(0, 4)) {
          const id = `func.yogada.${y.planet}`;
          const text = capWords(`Yogada ${y.planet} (${y.kind}): ${y.reason}.`, 42);
          items.push({ id, kind: 'functional_role', text, evidence: [id], tokens: estimateTokens(text) });
        }

        const cusp = assessVargaCuspSensitivity(this.engineSession.natal);
        items.push({
          id: 'func.cusp_sensitivity',
          kind: 'sensitivity',
          text: capWords(
            `Birthtime Sensitivity (Lagna ${cusp.lagnaDegInSign}°): ${cusp.advisory}`,
            42,
          ),
          evidence: ['func.cusp_sensitivity'],
          tokens: 30,
        });
      }
    }

    return this.paginate(items, 10);
  }

  /**
   * Inspects Parashari Argala (decisive intervention) & Virodhargala (obstruction)
   * plus Jaimini Rasi Drishti for any house (1..12), planet (e.g. "saturn"), or Arudha Pada (e.g. "AL", "A10", "UL").
   */
  inspect_argala(target: string): ToolResult {
    const clean = target.trim().toLowerCase();
    const lagnaSignIdx = this.getLagnaSignIndex();
    let targetSignIdx: number | null = null;
    let targetLabel = target;

    const hMatch = clean.match(/^(?:house|h)?(\d{1,2})$/);
    if (hMatch) {
      const h = Number(hMatch[1]);
      if (h >= 1 && h <= 12) {
        targetSignIdx = (lagnaSignIdx + h - 1) % 12;
        targetLabel = `House ${h}`;
      }
    } else if ((PLANET_IDS as readonly string[]).includes(clean)) {
      const pl = this.ws.getFact(`placement.${clean}`);
      if (pl) {
        targetSignIdx = Number(pl.args.signIndex ?? 0);
        targetLabel = `${clean} (H${pl.args.house})`;
      }
    } else if (this.engineSession) {
      const pada = this.engineSession
        .getArudhaPadas()
        .find((a) => a.code.toLowerCase() === clean);
      if (pada) {
        const idx = SIGN_IDS.indexOf(pada.sign.toLowerCase() as any);
        if (idx >= 0) {
          targetSignIdx = idx;
          targetLabel = `${pada.code} (${pada.name})`;
        }
      }
    }

    if (targetSignIdx === null) {
      return this.paginate(
        [
          {
            id: 'argala.not_found',
            kind: 'argala',
            text: `Could not resolve target "${target}". Pass a house (1-12), planet name (e.g. "saturn"), or Arudha code (AL, A10, UL).`,
            tokens: 18,
          },
        ],
        4,
      );
    }

    const report = computeArgalaForSign(this.ws, targetSignIdx, targetLabel);
    const slug = clean.replace(/[^a-z0-9]/g, '');
    const items: ToolItem[] = [
      {
        id: `argala.${slug}.summary`,
        kind: 'argala',
        text: capWords(
          `Argala & Rasi Drishti on ${report.targetLabel} (${report.targetSign}${report.ketuReversed ? ', Ketu-reversed counting' : ''}): ${report.interventions.filter((i) => !i.isObstructed).length} unobstructed intervention(s); Rasi Drishti planets=[${report.rasiDrishtiPlanets.map((r) => `${r.planet}(${r.sign})`).join(', ') || 'none'}].`,
          42,
        ),
        evidence: [`argala.${slug}.summary`],
        tokens: 34,
      },
    ];

    for (const iv of report.interventions) {
      const id = `argala.${slug}.${iv.relativePosition}`;
      const text = capWords(iv.meaning, 42);
      items.push({ id, kind: 'argala', text, evidence: [id], tokens: estimateTokens(text) });
    }

    return this.paginate(items, 10);
  }

  /**
   * Rule-safe classical remedies per PVR Ch. 34 & Ch. 37:
   * - Gemstones ONLY for Yogakarakas / Functional Benefics (never functional malefics or marakas).
   * - Weekday fasting for UL (marriage) and A10 (career).
   * - Ishta Devata from 12th house from Atmakaraka in D9.
   */
  inspect_remedies(domain?: string): ToolResult {
    const lagnaSignIdx = this.getLagnaSignIndex();
    const arudhas = this.engineSession ? this.engineSession.getArudhaPadas() : [];
    const karakas = this.engineSession ? this.engineSession.getKarakas() : [];
    const d9 = this.engineSession ? this.engineSession.getVargaChart('D9').placements : [];

    const rec = computeRuleSafeRemedies(lagnaSignIdx, this.engineSession?.isWaxingMoon ?? true, arudhas, karakas, d9);
    const items: ToolItem[] = [];

    if (rec.gemstoneCandidates.length > 0) {
      for (const g of rec.gemstoneCandidates.slice(0, 3)) {
        const id = `remedy.gem.${g.planet}`;
        const text = capWords(
          `Eligible gemstone for ${g.planet} (${g.role}): ${g.gemstone} in ${g.metal} (${g.finger}) — ${g.reason}.`,
          42,
        );
        items.push({ id, kind: 'remedy', text, evidence: [id], tokens: estimateTokens(text) });
      }
    }

    if (rec.excludedGemstonePlanets.length > 0) {
      const id = 'remedy.gem.contraindications';
      const list = rec.excludedGemstonePlanets
        .slice(0, 4)
        .map((e) => `${e.planet} (${e.reason.split('—')[0]!.trim()})`)
        .join('; ');
      items.push({
        id,
        kind: 'remedy',
        text: capWords(`Gemstone safety guardrail — avoid gemstones for: ${list}.`, 42),
        evidence: [id],
        tokens: 28,
      });
    }

    const domLower = domain?.toLowerCase() ?? '';
    if (rec.fastingGuidance.marriage && (!domLower || /marr|relat|love|spouse|partner/.test(domLower))) {
      const f = rec.fastingGuidance.marriage;
      const id = 'remedy.fasting.ul';
      items.push({
        id,
        kind: 'remedy',
        text: capWords(
          `Relationship remedy (UL in ${f.sign}, lord ${f.lord}): traditional weekday fasting or mindful charity on ${f.weekday}s.`,
          42,
        ),
        evidence: [id],
        tokens: 26,
      });
    }
    if (rec.fastingGuidance.career && (!domLower || /career|work|job|status|promot/.test(domLower))) {
      const f = rec.fastingGuidance.career;
      const id = 'remedy.fasting.a10';
      items.push({
        id,
        kind: 'remedy',
        text: capWords(
          `Career remedy (A10 in ${f.sign}, lord ${f.lord}): traditional weekday fasting or service on ${f.weekday}s.`,
          42,
        ),
        evidence: [id],
        tokens: 26,
      });
    }

    if (rec.ishtaDevata) {
      const id = 'remedy.ishta_devata';
      items.push({
        id,
        kind: 'remedy',
        text: capWords(
          `Ishta Devata (12th from AK ${rec.ishtaDevata.akPlanet} in D9 ${rec.ishtaDevata.karakamsaSign} -> ${rec.ishtaDevata.twelfthFromAkSign}): guided by ${rec.ishtaDevata.guidingPlanet} (${rec.ishtaDevata.deities}).`,
          42,
        ),
        evidence: [id],
        tokens: 30,
      });
    }

    for (const c of rec.charityActions.slice(0, 2)) {
      const id = `remedy.charity.${c.planet}`;
      items.push({
        id,
        kind: 'remedy',
        text: capWords(
          `Constructive ${c.planet} practice (${c.weekday}s): ${c.action}. Deities/stotras: ${c.deities}.`,
          42,
        ),
        evidence: [id],
        tokens: 28,
      });
    }

    return this.paginate(items, 10);
  }

  /**
   * Composite Divisional Analytics (PVR Ch. 12.5, 18, 25.4):
   * Computes Divisional Ashtakavarga (SAV), Natal Varga x Transit D1 hits, and active Varga Narayana Dasa.
   */
  inspect_varga_analytics(varga: string = 'D10'): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const vType = varga.toUpperCase() as VargaType;
    const vChart = this.engineSession.getVargaChart(vType);
    const items: ToolItem[] = [];

    // 1. Divisional Ashtakavarga SAV
    const divAv = computeDivisionalAshtakvarga(vChart);
    const savList = divAv.houseSav.map((h) => `H${h.house}(${h.sign}):${h.bindus}`).join(', ');
    items.push({
      id: `varga_sav.${vType.toLowerCase()}`,
      kind: 'varga_analytics',
      text: capWords(
        `${vType} Divisional SAV (Lagna ${vChart.lagnaSign}): Strong H[${divAv.strongHouses.join(',') || 'none'}] (>=30), Weak H[${divAv.weakHouses.join(',') || 'none'}] (<25). ${savList}.`,
        56,
      ),
      evidence: [`varga_sav.${vType.toLowerCase()}`],
      tokens: 42,
    });

    // 2. Divisional Transits (Natal Varga x Transit D1)
    const tr = this.engineSession.getTransits();
    if (tr) {
      const dTransits = computeDivisionalTransits(vChart, tr);
      const summary = dTransits
        .map((d) => `${d.planet} in ${vType} H${d.houseInVarga} (${d.transitSign}${d.retrograde ? 'R' : ''})`)
        .join('; ');
      items.push({
        id: `varga_transit.${vType.toLowerCase()}`,
        kind: 'varga_analytics',
        text: capWords(`${vType} Divisional Transits (Natal ${vType} x Transit D1): ${summary}.`, 52),
        evidence: [`varga_transit.${vType.toLowerCase()}`],
        tokens: 38,
      });
    }

    // 3. Active Varga Narayana Dasa
    const nd = computeNarayanaDasa(this.engineSession.natal, vType);
    const today = new Date().toISOString().slice(0, 10);
    const active = nd.periods.find((p) => p.startIso <= today && p.endIso >= today) ?? nd.periods[0];
    if (active) {
      const activeAd = active.antardasas?.find((ad) => ad.startIso <= today && ad.endIso >= today);
      const id = `narayana.${vType.toLowerCase()}.${active.sign}.${active.startIso}`;
      items.push({
        id,
        kind: 'varga_analytics',
        text: capWords(
          `Active ${vType} Narayana Dasa (seed ${nd.seedSign}): MD ${active.sign} (${active.startIso}..${active.endIso})${
            activeAd ? `, AD ${activeAd.sign} (${activeAd.startIso}..${activeAd.endIso})` : ''
          }.`,
          46,
        ),
        evidence: [id],
        tokens: 34,
      });
    }

    return this.paginate(items, 8);
  }

  /**
   * Classical Longevity & Vulnerability Analysis (PVR Ch. 14 & 23 / Charak Ch. XXIII):
   * Three Pairs (Alpayu/Madhyayu/Poornayu), Rudra, Trishoola Rasis, Maheswara, and Shoola Dasa windows with AK/Jupiter shields.
   */
  inspect_longevity(): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const rep = computeLongevityAndShoola(
      this.engineSession.natal,
      this.engineSession.getArudhaPadas(),
      this.engineSession.getKarakas(),
    );
    const items: ToolItem[] = [
      {
        id: 'longevity.three_pairs',
        kind: 'longevity',
        text: capWords(
          `Three-Pair Ayurdaya: ${rep.threePairs.finalVerdict.toUpperCase()} (${rep.threePairs.estimatedYearsRange}). ${rep.threePairs.explanation}`,
          52,
        ),
        evidence: ['longevity.three_pairs'],
        tokens: 38,
      },
      {
        id: 'longevity.rudra_maheswara',
        kind: 'longevity',
        text: capWords(
          `Rudra=${rep.rudra} in ${rep.rudraSign} -> Trishoola Rasis=[${rep.trishoolaSigns.join(', ')}]. Maheswara (8th from AK)=${rep.maheswara}.`,
          44,
        ),
        evidence: ['longevity.rudra_maheswara'],
        tokens: 30,
      },
    ];

    for (const vw of rep.vulnerabilityWindows.slice(0, 5)) {
      const id = `longevity.shoola.${vw.sign}.${vw.startIso}`;
      const shield = vw.protectedBy.length > 0 ? ` [Shielded by ${vw.protectedBy.join(' & ')}]` : ' [Unshielded — exercise caution]';
      items.push({
        id,
        kind: 'longevity',
        text: capWords(
          `Shoola Window ${vw.sign} (${vw.startIso}..${vw.endIso}): ${vw.reason}${shield}.`,
          46,
        ),
        evidence: [id],
        tokens: 32,
      });
    }

    return this.paginate(items, 10);
  }

  /**
   * Sarvatobhadra Chakra (9x9 Grid 3-Line Vedha on natal stars, Rasis & Special Tithis)
   * plus Ingress-based Transit Murthis (Swarna/Rajata/Taamra/Loha — PVR Ch. 26.2 & 26.8).
   */
  async inspect_sbc(): Promise<ToolResult> {
    if (!this.engineSession) return this.paginate([], 8);
    let ingressMurthis: Partial<Record<PlanetId, { houseFromNatalMoon: number; dateIso?: string }>> | undefined;
    try {
      ingressMurthis = await this.engineSession.getSlowPlanetIngressMurthis();
    } catch {
      ingressMurthis = undefined;
    }
    const rep = computeSbcAndMurthis(
      this.engineSession.natal,
      this.engineSession.getTransits(),
      ingressMurthis,
    );
    const st = rep.specialTithis;
    const items: ToolItem[] = [
      {
        id: 'sbc.summary',
        kind: 'sbc',
        text: capWords(
          `${rep.netSummary} Special Tithis: Janma=#${st.janma.tithiNumber}(${st.janma.group}), Karma=#${st.karma.tithiNumber}(${st.karma.group}), Dhana=#${st.dhana.tithiNumber}(${st.dhana.group}), Vivaha=#${st.vivaha.tithiNumber}(${st.vivaha.group}).`,
          54,
        ),
        evidence: ['sbc.summary'],
        tokens: 40,
      },
    ];

    for (const vh of rep.vedhaHits.slice(0, 6)) {
      const id = `sbc.vedha.${vh.planet}`;
      const text = capWords(
        `SBC ${vh.nature.toUpperCase()} Vedha by ${vh.planet} (${vh.transitNakshatra}) -> ${vh.hits.join(', ')}.`,
        48,
      );
      items.push({ id, kind: 'sbc', text, evidence: [id], tokens: estimateTokens(text) });
    }

    if (rep.murthis.length > 0) {
      const summaryLine = rep.murthis
        .map(
          (m) =>
            `${m.planet}:${m.murthi.split(' ')[0]}(H${m.houseFromNatalMoon}${m.ingressDateIso ? ` @${m.ingressDateIso}` : ''})`,
        )
        .join(', ');
      items.push({
        id: 'sbc.murthi',
        kind: 'sbc',
        text: capWords(`Ingress-based Transit Murthis (Moon from natal Moon at Rashi ingress): ${summaryLine}.`, 56),
        evidence: ['sbc.murthi'],
        tokens: 34,
      });
    }

    return this.paginate(items, 10);
  }

  /**
   * Bhrigu Nandi Nadi (BNN): Bhrigu Bindu + degree-ordered 1-5-9 karaka flows + slow transit hits.
   */
  inspect_bnn(focus?: string): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const bnn = this.engineSession.getBnnAnalysis();
    const bb = bnn.bhriguBindu;
    const items: ToolItem[] = [
      {
        id: 'bnn.bhrigu_bindu',
        kind: 'bnn',
        text: capWords(
          `Bhrigu Bindu at ${bb.sign} ${bb.degInSign}° (H${bb.houseFromLagna} Lagna, H${bb.houseFromMoon} Moon, ${bb.nakshatra}, Star=${bb.starLord}, Sub=${bb.subLord})${bb.planetsNearBindu.length ? `. Near: ${bb.planetsNearBindu.map((x) => `${x.planet}(${x.orbDeg}°)`).join(', ')}` : ''}.`,
          56,
        ),
        evidence: ['bnn.bhrigu_bindu'],
        tokens: 40,
      },
    ];

    const fLower = focus?.toLowerCase() ?? '';
    const keys = fLower && bnn.karakaChains[fLower] ? [fLower] : ['jupiter', 'saturn', 'venus', 'mars', 'mercury', 'moon'];
    for (const k of keys) {
      const ch = bnn.karakaChains[k];
      if (!ch) continue;
      const id = `bnn.karaka.${k}`;
      items.push({
        id,
        kind: 'bnn',
        text: capWords(`${ch.theme}: ${ch.summary}`, 58),
        evidence: [id],
        tokens: 42,
      });
    }

    for (const ta of bnn.transitActivations.slice(0, 4)) {
      const id = `bnn.transit.${ta.transitPlanet}.${ta.target}`;
      items.push({
        id,
        kind: 'bnn',
        text: capWords(ta.note, 48),
        evidence: [id],
        tokens: 28,
      });
    }

    return this.paginate(items, 12);
  }

  /**
   * Classical Micro-Conditions: Graha Yuddha, Yogi/Avayogi/Dagdha Rashi, Mrityu Bhaga,
   * 64th Navamsha / 22nd Drekkana, and Shadbala Ishta vs Kashta Phala.
   */
  inspect_micro_conditions(): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const mc = this.engineSession.getMicroConditions();
    const sb = this.engineSession.getShadbala();
    const items: ToolItem[] = [];

    if (mc.planetaryWars.length > 0) {
      for (const w of mc.planetaryWars) {
        const id = `micro.war.${w.winner}.${w.loser}`;
        items.push({
          id,
          kind: 'micro_conditions',
          text: capWords(
            `Graha Yuddha in ${w.sign} (H${w.houseFromLagna}, ${w.separationDeg}° orb): ${w.winner} defeats ${w.loser} (${w.reason}).`,
            54,
          ),
          evidence: [id],
          tokens: 34,
        });
      }
    } else {
      items.push({
        id: 'micro.war.none',
        kind: 'micro_conditions',
        text: 'No planetary wars (Graha Yuddha <= 1°) present in natal chart.',
        evidence: ['micro.war.none'],
        tokens: 14,
      });
    }

    const ya = mc.yogiAvayogi;
    items.push({
      id: 'micro.yogi_avayogi',
      kind: 'micro_conditions',
      text: capWords(
        `Yogi Point (${ya.yogiPointSign}): Yogi=${ya.yogiPlanet}, DuplicateYogi/Sahayogi=${ya.duplicateYogi}, Avayogi=${ya.avayogiPlanet} (sign lord ${ya.avayogiSignLord}). Tithi=${ya.tithiName}; Dagdha Rashi=[${ya.dagdhaRashis.map((d) => `${d.sign}(H${d.houseFromLagna})`).join(', ') || 'none'}]; Planets in Dagdha=[${ya.planetsInDagdhaRashi.join(', ') || 'none'}].`,
        60,
      ),
      evidence: ['micro.yogi_avayogi'],
      tokens: 46,
    });

    items.push({
      id: 'micro.mrityu_bhaga',
      kind: 'micro_conditions',
      text: capWords(
        mc.mrityuBhagaHits.length > 0
          ? `Mrityu Bhaga hits: ${mc.mrityuBhagaHits.map((m) => `${m.body} @${m.degInSign}° ${m.sign} (H${m.houseFromLagna}, MB=${m.mrityuDeg}°, ${m.severity})`).join('; ')}.`
          : 'No natal planets or Lagna within Mrityu Bhaga (<= 1.5°).',
        56,
      ),
      evidence: ['micro.mrityu_bhaga'],
      tokens: 36,
    });

    const l64 = mc.navamsha64AndDrekkana22.fromLagna;
    const m64 = mc.navamsha64AndDrekkana22.fromMoon;
    items.push({
      id: 'micro.khara_64_22',
      kind: 'micro_conditions',
      text: capWords(
        `64th Navamsha: Lagna->${l64.navamsha64Sign} (Khara ${l64.khara64Lord}, natal=[${l64.natalPlanetsIn64th.join(',') || 'none'}]), Moon->${m64.navamsha64Sign} (${m64.khara64Lord}). 22nd Drekkana: Lagna->${l64.drekkana22Sign} (${l64.khara22Lord}, natal=[${l64.natalPlanetsIn22nd.join(',') || 'none'}]).`,
        60,
      ),
      evidence: ['micro.khara_64_22'],
      tokens: 44,
    });

    const ishtaEntries = Object.entries(sb.planets)
      .filter(([, p]) => p.ishtaPhala !== undefined && p.kashtaPhala !== undefined)
      .map(([name, p]) => ({ name, ishta: p.ishtaPhala!, kashta: p.kashtaPhala! }))
      .sort((a, b) => (b.ishta - b.kashta) - (a.ishta - a.kashta));
    if (ishtaEntries.length > 0) {
      items.push({
        id: 'micro.ishta_kashta',
        kind: 'micro_conditions',
        text: capWords(
          `Ishta vs Kashta Phala balance: ${ishtaEntries.map((x) => `${x.name}(I:${x.ishta.toFixed(0)}/K:${x.kashta.toFixed(0)})`).join(', ')}.`,
          56,
        ),
        evidence: ['micro.ishta_kashta'],
        tokens: 38,
      });
    }

    return this.paginate(items, 10);
  }

  /**
   * Exact Degree Precision Transit Scanner: ingresses w/ Moon Murthi house, Rx/D stations,
   * exact <=2.5° degree hits to natal points + Bhrigu Bindu, and eclipses.
   */
  async inspect_precision_transits(fromIso?: string, toIso?: string): Promise<ToolResult> {
    if (!this.engineSession) return this.paginate([], 8);
    const now = new Date();
    const start = fromIso ? fromIso : now.toISOString().slice(0, 10);
    const end = toIso
      ? toIso
      : new Date(now.getTime() + 540 * 86400 * 1000).toISOString().slice(0, 10);

    const rep = await this.engineSession.getPrecisionTransitEvents(start, end);
    const items: ToolItem[] = [
      {
        id: 'precision_transit.summary',
        kind: 'precision_transits',
        text: capWords(
          `Precision Transit Scan (${rep.fromIso}..${rep.toIso}): ${rep.ingresses.length} ingress(es), ${rep.exactHits.length} exact degree hit(s) <=2.5°, ${rep.stations.length} station(s), ${rep.eclipses.length} eclipse(s).`,
          52,
        ),
        evidence: ['precision_transit.summary'],
        tokens: 34,
      },
    ];

    const precisionWindows: TimingWindow[] = [];
    for (const ing of rep.ingresses.slice(0, 10)) {
      const id = `precision_transit.ingress.${ing.planet}.${ing.dateIso}`;
      items.push({
        id,
        kind: 'precision_transits',
        text: capWords(
          `INGRESS ${ing.dateIso}: ${ing.planet.toUpperCase()} ${ing.fromSign} -> ${ing.toSign} (Moon in H${ing.moonHouseAtIngress} from natal Moon)${ing.retrogradeIngress ? ' [Rx]' : ''}.`,
          48,
        ),
        evidence: [id],
        tokens: 30,
      });
      precisionWindows.push({
        id,
        startUtc: ing.dateIso.slice(0, 10),
        endUtc: ing.dateIso.slice(0, 10),
        lord: ing.planet,
        level: 2,
        score: 76,
        activatedHouses: [ing.moonHouseAtIngress],
        reason: `${ing.planet} ingress into ${ing.toSign}`,
      });
    }

    // Spread exact degree hits across all 4 quarters of [start, end] so H2 hits aren't sliced off by early H1 hits
    const hitStartMs = Date.parse(`${rep.fromIso.slice(0, 10)}T12:00:00Z`);
    const hitEndMs = Date.parse(`${rep.toIso.slice(0, 10)}T12:00:00Z`);
    const hitSpanMs = Math.max(1, hitEndMs - hitStartMs);
    const maxHits = 12;
    let selectedHits = rep.exactHits;
    if (rep.exactHits.length > maxHits) {
      const hitBuckets: Array<typeof rep.exactHits> = [[], [], [], []];
      for (const h of rep.exactHits) {
        const ms = Date.parse(`${h.exactDateIso.slice(0, 10)}T12:00:00Z`);
        const ratio = Number.isFinite(ms) ? Math.max(0, Math.min(0.9999, (ms - hitStartMs) / hitSpanMs)) : 0;
        hitBuckets[Math.min(3, Math.floor(ratio * 4))]!.push(h);
      }
      const pickedSet = new Set<(typeof rep.exactHits)[number]>();
      // Up to 2 tightest-orb hits per quarter first
      for (const b of hitBuckets) {
        const sorted = [...b].sort((a, x) => a.minOrbDeg - x.minOrbDeg);
        for (const h of sorted.slice(0, 2)) pickedSet.add(h);
      }
      // Fill remaining slots up to maxHits by tightest orb
      for (const h of [...rep.exactHits].sort((a, x) => a.minOrbDeg - x.minOrbDeg)) {
        if (pickedSet.size >= maxHits) break;
        pickedSet.add(h);
      }
      selectedHits = Array.from(pickedSet).sort((a, b) => a.exactDateIso.localeCompare(b.exactDateIso));
    }

    for (const hit of selectedHits) {
      const id = `precision_transit.hit.${hit.transitPlanet}.${hit.targetPoint}.${hit.exactDateIso}`;
      items.push({
        id,
        kind: 'precision_transits',
        text: capWords(
          `EXACT HIT ${hit.exactDateIso} (${hit.windowStartIso}..${hit.windowEndIso}): Transit ${hit.transitPlanet} in ${hit.transitSign} (H${hit.houseFromLagna} Lagna) ${hit.aspect} natal ${hit.targetPoint} (min orb ${hit.minOrbDeg}°).`,
          54,
        ),
        evidence: [id],
        tokens: 38,
      });
      precisionWindows.push({
        id,
        startUtc: hit.windowStartIso.slice(0, 10),
        endUtc: hit.windowEndIso.slice(0, 10),
        lord: hit.transitPlanet,
        level: 2,
        score: 78,
        activatedHouses: [hit.houseFromLagna],
        reason: `Exact ${hit.transitPlanet} ${hit.aspect} natal ${hit.targetPoint}`,
      });
    }

    for (const st of rep.stations.slice(0, 6)) {
      const id = `precision_transit.station.${st.planet}.${st.dateIso}`;
      items.push({
        id,
        kind: 'precision_transits',
        text: capWords(
          `STATION ${st.dateIso}: ${st.planet} ${st.type === 'station_rx' ? 'turns Retrograde' : 'turns Direct'} at ${st.sign} ${st.degInSign}°.`,
          42,
        ),
        evidence: [id],
        tokens: 26,
      });
      precisionWindows.push({
        id,
        startUtc: st.dateIso.slice(0, 10),
        endUtc: st.dateIso.slice(0, 10),
        lord: st.planet,
        level: 2,
        score: 70,
        activatedHouses: [],
        reason: `${st.planet} ${st.type === 'station_rx' ? 'retrograde' : 'direct'} station in ${st.sign}`,
      });
    }

    for (const ecl of rep.eclipses.slice(0, 4)) {
      const id = `precision_transit.eclipse.${ecl.dateIso}`;
      const hitsStr = ecl.natalPointsWithinOrb.length
        ? ` — activates [${ecl.natalPointsWithinOrb.map((n) => `${n.point}(${n.orbDeg}°)`).join(', ')}]`
        : '';
      items.push({
        id,
        kind: 'precision_transits',
        text: capWords(
          `${ecl.type === 'solar_eclipse' ? 'SOLAR ECLIPSE' : 'LUNAR ECLIPSE'} ${ecl.dateIso} at ${ecl.sign} ${ecl.degInSign}° (H${ecl.houseFromLagna} Lagna, H${ecl.houseFromMoon} Moon)${hitsStr}.`,
          52,
        ),
        evidence: [id],
        tokens: 34,
      });
      precisionWindows.push({
        id,
        startUtc: ecl.dateIso.slice(0, 10),
        endUtc: ecl.dateIso.slice(0, 10),
        lord: ecl.type,
        level: 2,
        score: 74,
        activatedHouses: [ecl.houseFromLagna],
        reason: `${ecl.type === 'solar_eclipse' ? 'Solar' : 'Lunar'} eclipse in ${ecl.sign} H${ecl.houseFromLagna}`,
      });
    }

    return this.returnWindows(items, precisionWindows, 24);
  }

  /**
   * Family Member Varga Derivation (PVR Ch. 13.4.2):
   * D12 Parents, D3 Siblings (odd-forward / even-backward), D7 Children (odd-forward / even-backward), D9 Spouse.
   */
  inspect_family_vargas(member?: string): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const all = computeFamilyMemberVargas(this.engineSession.natal);
    const q = member?.toLowerCase().trim();
    const list = q
      ? all.filter((m) => m.id.includes(q) || m.member.toLowerCase().includes(q) || m.varga.toLowerCase() === q)
      : all;
    const items: ToolItem[] = (list.length > 0 ? list : all).map((m) => ({
      id: m.id,
      kind: 'family_varga',
      text: capWords(m.summary, 46),
      evidence: [m.id],
      tokens: estimateTokens(m.summary),
    }));
    return this.paginate(items, 10);
  }

  /**
   * K.N. Rao Empirical Audit (Checklists I–III, 10-Level Maraka Hierarchy, Educational Counseling >80% Formula,
   * 7-Point Political Profile, and Astro-Psychology Blind Diagnosis).
   */
  inspect_kn_rao_audit(
    focus: 'all' | 'checklists' | 'education' | 'politics' | 'psychology' | 'maraka' = 'all',
  ): ToolResult {
    if (!this.engineSession) return this.paginate([], 8);
    const natal = this.engineSession.natal;
    const items: ToolItem[] = [];

    if (focus === 'all' || focus === 'checklists' || focus === 'maraka') {
      const cl = runKnRaoChecklists(natal);
      items.push({
        id: 'kn_rao.checklist.crossovers',
        kind: 'kn_rao_audit',
        text: capWords(
          `Checklist II Crossovers: Exalt-D1/Debil-D9 (red flag)=[${cl.d1ExaltD9Debil.join(',') || 'none'}]; Debil-D1/Strong-D9 (hidden strength)=[${cl.d1DebilD9Strong.join(',') || 'none'}]. Benefic-sign planets=${cl.beneficSignCount}, Malefic-sign=${cl.maleficSignCount}.`,
          52,
        ),
        evidence: ['kn_rao.checklist.crossovers'],
        tokens: 38,
      });

      items.push({
        id: 'kn_rao.checklist.drekkana_vainashika',
        kind: 'kn_rao_audit',
        text: capWords(
          `22nd Drekkana Lord=${cl.drekkana22Lord} (${cl.drekkana22Sign}); 23rd Vainashika Star=${cl.vainashika23Star} (lord ${cl.vainashika23Lord}). Leo(royalty)=[${cl.leoPlanets.join(',') || 'none'}], Sagittarius(seal)=[${cl.sagittariusPlanets.join(',') || 'none'}].`,
          50,
        ),
        evidence: ['kn_rao.checklist.drekkana_vainashika'],
        tokens: 38,
      });

      if (cl.lagnaRemark) {
        items.push({
          id: 'kn_rao.checklist.lagna_remark',
          kind: 'kn_rao_audit',
          text: capWords(`Madhya Parashari Table 19B: ${cl.lagnaRemark}`, 46),
          evidence: ['kn_rao.checklist.lagna_remark'],
          tokens: 30,
        });
      }

      if (focus === 'all' || focus === 'maraka') {
        const topMarakas = cl.marakaHierarchy
          .slice(0, 5)
          .map((m) => `L${m.level} ${m.label}=[${m.planets.join(',')}]`)
          .join('; ');
        items.push({
          id: 'kn_rao.maraka_hierarchy',
          kind: 'kn_rao_audit',
          text: capWords(
            `10-Level Maraka Hierarchy: ${topMarakas}.${cl.yamaOverride ? ` ${cl.yamaOverride}` : ''}`,
            52,
          ),
          evidence: ['kn_rao.maraka_hierarchy'],
          tokens: 38,
        });
      }
    }

    if (focus === 'all' || focus === 'education') {
      const edu = analyzeEducationStream(natal);
      items.push({
        id: 'kn_rao.education_formula',
        kind: 'kn_rao_audit',
        text: capWords(`${edu.summary} Streams: ${edu.suggestedStreams.slice(0, 2).join(' | ')}.`, 56),
        evidence: ['kn_rao.education_formula'],
        tokens: 44,
      });
    }

    if (focus === 'all' || focus === 'politics') {
      const pol = analyzePoliticalCareer(natal);
      items.push({
        id: 'kn_rao.political_profile',
        kind: 'kn_rao_audit',
        text: capWords(`${pol.summary} Entry trigger: ${pol.publicEntryTrigger}`, 56),
        evidence: ['kn_rao.political_profile'],
        tokens: 44,
      });
    }

    if (focus === 'all' || focus === 'psychology') {
      const maha = this.ws.getFact('dasha.current.maha');
      const antar = this.ws.getFact('dasha.current.antar');
      const mdLord = maha ? (String(maha.value).toLowerCase() as PlanetId) : null;
      const adLord = antar ? (String(antar.value).toLowerCase() as PlanetId) : null;
      const psy = diagnoseAstroPsychology(natal, mdLord, adLord);
      items.push({
        id: 'kn_rao.astro_psychology',
        kind: 'kn_rao_audit',
        text: capWords(`${psy.summary} Counseling: ${psy.counselingLevers[0] ?? ''}`, 56),
        evidence: ['kn_rao.astro_psychology'],
        tokens: 42,
      });
    }

    return this.paginate(items, 10);
  }

  inspect_life_events(referenceDateIso?: string, skillIds?: string[]): ToolResult {
    if (!this.engineSession) return this.paginate([]);
    const report = evaluateLifeEventsCalibration(this.engineSession, referenceDateIso, skillIds);
    const items: ToolItem[] = [{
      id: 'life_events.calibration_summary', kind: 'life_events', text: report.summary,
      evidence: ['life_events.calibration_summary'], tokens: estimateTokens(report.summary),
    }];
    for (const event of report.items) {
      items.push({
        id: event.id, kind: 'life_events', text: event.note,
        evidence: [event.id], tokens: estimateTokens(event.note),
      });
    }
    return this.paginate(items, 12);
  }

  async inspect_convergence(
    domainSkillId: string,
    targetYear?: number,
    includeAnnual?: boolean,
    referenceDateIso?: string,
    mode: 'natal_only' | 'full' = 'full',
    horizon?: TimelineHorizon,
    horizonMonths?: number,
    horizonDays?: number,
    timeframe?: { from: string; to: string },
  ): Promise<ToolResult> {
    if (!this.engineSession) return this.paginate([], 8);
    const report = await computeDomainConvergenceMatrix(this.ws, this.engineSession, domainSkillId, {
      targetYear,
      includeAnnual,
      careerReasoning: this.options.careerReasoning,
      referenceDateIso,
      mode,
      horizon,
      horizonMonths,
      horizonDays,
      timeframe,
    });
    this.convergenceReports.push(report);


    const prefix = `convergence.${domainSkillId}`;
    const tl = report.forwardTimeline;
    const ingressLine =
      tl && tl.ingresses.length > 0
        ? tl.ingresses
            .map((i) => `${i.planet} ${i.fromSign}->${i.toSign} on ${i.dateIso} (H${i.toHouseFromLagna}, SAV ${i.toSav}${i.retrograde ? 'R' : ''})`)
            .join('; ')
        : '';

    const items: ToolItem[] = [
      {
        id: `${prefix}.verdict`,
        kind: 'convergence',
        text: capWords(
          `Convergence [${report.label}] Confidence=${report.confidenceGrade} (${report.confidenceReason}) | ${report.threePlaneSummary}`,
          64,
        ),
        evidence: [`${prefix}.verdict`],
        tokens: 46,
      },
      {
        id: `${prefix}.natal_promise`,
        kind: 'convergence',
        text: capWords(report.natalPromise.summary, 64),
        evidence: [`${prefix}.natal_promise`],
        tokens: 46,
      },
      ...(mode === 'natal_only'
        ? []
        : [
            {
              id: `${prefix}.dasha_convergence`,
              kind: 'convergence' as const,
              text: capWords(report.dashaConvergence.summary, 64),
              evidence: [`${prefix}.dasha_convergence`],
              tokens: 46,
            },
            {
              id: `${prefix}.transit_gate`,
              kind: 'convergence' as const,
              text: capWords(report.transitGate.summary, 52),
              evidence: [`${prefix}.transit_gate`],
              tokens: 36,
            },
          ]),
      ...(report.annualConfirmation
        ? [
            {
              id: `${prefix}.annual`,
              kind: 'convergence',
              text: capWords(report.annualConfirmation.summary, 60),
              evidence: [`${prefix}.annual`],
              tokens: 42,
            },
          ]
        : []),
      ...(report.assessment ? [{
        id: `${prefix}.assessment`,
        kind: 'convergence' as const,
        text: [
          'Career activity only. Distinguish an internal assignment from changing employers. No specific outcome follows.',
          report.assessment.signals.find((r) => r.method === 'houseLord')?.reason,
          report.assessment.signals.find((r) => r.cancelledBy)?.reason,
          `${report.assessment.scope} balance ${report.assessment.balance}. ${report.assessment.limitation}`,
          tl?.phases.some((p) => p.assessment?.withholdTiming)
            ? 'Only listed eligible phases may be used for career timing.' : '',
        ].filter(Boolean).join(' '),
        evidence: ['lord.house10'],
        tokens: 90,
      }] : []),
      ...(tl?.pastCalibrationAnchor
        ? [
            {
              id: `${prefix}.past_anchor`,
              kind: 'convergence',
              text: capWords(`Past Calibration Anchor (for Intensive Verification reflect): ${tl.pastCalibrationAnchor}. Current: ${tl.currentAnchor}.`, 60),
              evidence: [`${prefix}.past_anchor`],
              tokens: 42,
            },
          ]
        : []),
      ...(tl
        ? [
            {
              id: `${prefix}.transit_ingresses`,
              kind: 'convergence' as const,
              text: capWords(
                ingressLine
                  ? `Forward Horizon [${tl.horizon} | ${tl.granularity}] (${tl.fromIso}..${tl.toIso}) — Slow-Mover Sign Ingresses: ${ingressLine}.`
                  : `Forward Horizon [${tl.horizon} | ${tl.granularity}] (${tl.fromIso}..${tl.toIso}) — No Jupiter/Saturn sign ingress inside this span; shifts driven by Dasha & transit aspects.`,
                76,
              ),
              evidence: [`${prefix}.transit_ingresses`],
              tokens: 48,
            },
          ]
        : []),
      ...(tl?.microDigest
        ? [
            {
              id: `${prefix}.micro_digest`,
              kind: 'convergence' as const,
              text: capWords(`Micro-Horizon Digest (Masaphala + Muhurta + Exact Hits): ${tl.microDigest}`, 88),
              evidence: [`${prefix}.micro_digest`],
              tokens: 58,
            },
          ]
        : []),
      ...(tl?.yearlyStrip?.length
        ? [
            {
              id: `${prefix}.yearly_strip`,
              kind: 'convergence' as const,
              text: capWords(`Multi-Year Varshaphala Strip: ${tl.yearlyStrip.join(' | ')}`, 96),
              evidence: [`${prefix}.yearly_strip`],
              tokens: 64,
            },
          ]
        : []),
      ...(tl?.phases ?? []).filter((p) => !p.assessment?.withholdTiming).map((p) => ({
        id: p.id,
        kind: 'timing_window' as const,
        text: capWords(`TIMELINE PHASE [${p.id}] ${p.summary}`, 64),
        strength: p.score,
        evidence: [p.id],
        tokens: 44,
      })),
      ...report.mustDisclose.map((m) => ({
        id: `${prefix}.must_disclose.${m.code}`,
        kind: 'convergence',
        text: capWords(`MUST_DISCLOSE [${m.severity.toUpperCase()}]: ${m.summary}`, 58),
        evidence: [`${prefix}.must_disclose.${m.code}`],
        tokens: 40,
      })),
    ];
    return this.returnWindows(items, tl?.seededWindows ?? [], 24);
  }
}
