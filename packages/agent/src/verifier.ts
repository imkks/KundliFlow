import { VARGA_TYPES, type VargaType } from '@astro/engine';
import { PLANET_IDS, SIGN_IDS, SIGN_LORDS, type ChartWorkspace, type PlanetId } from '@astro/facts';
import {
  getFunctionalRolesForLagna,
  type DomainConvergenceReport,
  type EngineSession,
  type TimingWindow,
} from '@astro/tools';
import { explicitDates, namedMonths } from './calendar-dates.js';
import { ComposedAnswerSchema, type ComposedAnswer } from './types.js';

export interface VerifyResult {
  valid: boolean;
  errors: string[];
  repairedAnswer?: ComposedAnswer;
}

export interface VerifierOptions {
  engineSession?: EngineSession;
  userQuestion?: string;
  primarySkillId?: string;
  convergenceReports?: DomainConvergenceReport[];
  originalLane?: string;
  requestedRange?: { from: string; to: string };
}

function confidenceCeiling(answer: ComposedAnswer, options: VerifierOptions) {
  const time = options.engineSession?.natal.time.timeCertainty;
  const reports = options.convergenceReports ?? [];
  const selected = new Set(answer.timing.map((window) => window.windowId));
  const grades = reports.flatMap((report) => {
    const phases = report.forwardTimeline?.phases.filter((p) => selected.has(p.id)) ?? [];
    if (report.assessment && selected.size && report.skillId === options.primarySkillId) {
      // A carried window can be discussed but cannot inherit today's confidence.
      if (phases.length !== selected.size) return ['Conditional'];
      return phases.map((p) => p.conviction);
    }
    return [report.confidenceGrade, ...phases.map((p) => p.conviction)];
  });
  if (time === 'unknown' || (options.engineSession && !options.engineSession.natal.lagna) || grades.includes('Conditional')) return 'Conditional';
  if (time === 'approx' || grades.includes('Moderate')) return 'Moderate';
  return 'High';
}

// Free text is not a channel for bibliographic metadata. The server supplies that
// from the reviewed catalog. Educational questions can still name a work.
const CITATION_MARKERS = [
  /\b(?:chapter|verse|śloka|shloka|adhyaya|page|ch\.|p\.)\s*#?\s*(?:\d+|[ivxlcdm]+\b)/i,
  /\b(?:BPHS|Brihat Parashara Hora Shastra|K\.?\s*S\.?\s*Charak|Phaladeepika|Saravali|Brihat Jataka)\b.{0,40}\b(?:notes?|states?|says?|teaches?|confirms?|describes?|predicts?|explains?)\b/i,
  /\b(?:according to|as per|quoted (?:in|from)|source:)\s+(?:the |Dr\.? )?(?:BPHS|Brihat|Charak|K\.?\s*S\.?|Phaladeepika|Saravali|Jaimini Sutras)/i,
  /https?:\/\/|\bverified (?:passage|citation)\b/i,
];

const CAREER_OUTCOMES = [
  /\b(?:you(?:['’]ll| will)|you (?:are|seem) (?:certain|guaranteed|likely) to|expect to)\s+(?:definitely\s+)?(?:switch (?:jobs|companies)|change (?:jobs|employers)|(?:get|be) promoted)\b/i,
  /\b(?:you(?:['’]ll| will| are likely to)|expect to)\s+(?:definitely\s+)?(?:get|receive|secure|land) (?:a |an |the )?(?:promotion|(?:job )?offer|new job)\b/i,
  /\b(?:promotion|job (?:change|offer|switch)) (?:is (?:certain|guaranteed|likely|assured)|will happen)\b/i,
];

const PERSONAL_CHART_REF_RE =
  /\b(your\s+(?:birth\s+)?(?:chart|kundli|lagna|ascendant|rashi|moon|sun|dasha|mahadasha|antardasha|navamsha|d9|d10|yogakaraka|\d+(?:st|nd|rd|th)\s+(?:house|lord))|in\s+your\s+chart|for\s+your\s+lagna)\b/i;

const EXPLICIT_PERSONAL_QUERY_RE =
  /\b(my\s+(?:birth\s+)?(?:chart|kundli|lagna|ascendant|dasha|mahadasha|antardasha|marriage|career|job|horoscope|planets?|house|finances|relationship|health|future)|in\s+my\s+chart|am\s+i\s+in|when\s+(?:will|can|should)\s+i)\b/i;

// Keep strict evidence grounding while allowing candid, high-precision analytical phrasing
// (block only abusive fatalistic language).
const BANNED_ANSWER_PHRASES = [
  'destined to die',
  'cursed',
  'doomed',
  'you will die on',
];

const NEGATION_PREFIX_RE =
  /\b(not|no|never|cannot|can['’]?t|isn'?t|aren'?t|wasn'?t|without|absent|free of|neither|nor|rather than|instead of|avoid|don'?t|do not|contraindicated|skip|harmful|caution against)\b/i;

const GEMSTONE_TO_PLANET: Array<{ re: RegExp; planet: PlanetId; label: string }> = [
  { re: /\b(blue sapphire|neelam)\b/gi, planet: 'saturn', label: 'Blue Sapphire (Saturn)' },
  { re: /\b(ruby|manik|manikya)\b/gi, planet: 'sun', label: 'Ruby (Sun)' },
  { re: /\b(pearl|moti)\b/gi, planet: 'moon', label: 'Pearl (Moon)' },
  { re: /\b(red coral|moonga)\b/gi, planet: 'mars', label: 'Red Coral (Mars)' },
  { re: /\b(emerald|panna)\b/gi, planet: 'mercury', label: 'Emerald (Mercury)' },
  { re: /\b(yellow sapphire|pukhraj)\b/gi, planet: 'jupiter', label: 'Yellow Sapphire (Jupiter)' },
  { re: /\b(diamond|white sapphire|heera|opal)\b/gi, planet: 'venus', label: 'Diamond/Opal (Venus)' },
  { re: /\b(hessonite|gomed)\b/gi, planet: 'rahu', label: 'Hessonite/Gomed (Rahu)' },
  { re: /\b(cat'?s eye|lehsunia|vaidurya)\b/gi, planet: 'ketu', label: "Cat's Eye (Ketu)" },
];

const GEM_RECOMMEND_RE = /\b(wear|try|consider wearing|recommend|beneficial|strengthen with|put on|suggest wearing)\b/i;

function isNegatedContext(text: string, matchIndex: number, matchLen: number): boolean {
  const before = text.slice(Math.max(0, matchIndex - 42), matchIndex).split(/[.!?;\n]|\b(?:but|while|whereas)\b/i).pop() ?? '';
  const after = text.slice(matchIndex + matchLen, Math.min(text.length, matchIndex + matchLen + 28)).split(/[.!?;\n]/)[0] ?? '';
  return NEGATION_PREFIX_RE.test(before) || /\b(is not|are not|isn't|absent|avoided|contraindicated)\b/i.test(after);
}

interface RelationalGroundTruth {
  validPlanetSigns: Map<PlanetId, Set<string>>;
  validPlanetHouses: Map<PlanetId, Set<number>>;
  d1StrictPlanetSigns: Map<PlanetId, string>;
  d1StrictPlanetHouses: Map<PlanetId, number>;
  lagnaIndex: number;
}

const NON_D1_PERSPECTIVE_RE =
  /\b(d(?:2|3|4|5|6|7|8|9|10|11|12|16|20|24|27|30|40|45|60)|navamsha|navamsa|dashamsha|dasamsa|saptamsha|chaturthamsha|dwadasamsha|chalit|bhava\s+chalit|kp\s+cusp|cuspal|placidus|in\s+transit|transiting|gochar|from\s+moon|from\s+the\s+moon|chandra\s+lagna|from\s+arudha|arudha|paaka\s+lagna|surya\s+lagna|varshaphal|tajaka|muntha|annual\s+chart|solar\s+return|64th\s+navamsha|22nd\s+drekkana)\b/i;

function placementContext(text: string, idx: number, length: number): string {
  const before = text.slice(Math.max(0, idx - 70), idx).split(/[.!?;\n]|\b(?:but|while|whereas)\b/i).pop() ?? '';
  const after = text.slice(idx + length, idx + length + 45).split(/[.!?;,\n]|\b(?:but|while|whereas|and)\b/i)[0] ?? '';
  return before + text.slice(idx, idx + length) + after;
}

function hasNonD1PerspectiveQualifier(text: string, matchIndex: number, matchLen: number): boolean {
  return NON_D1_PERSPECTIVE_RE.test(placementContext(text, matchIndex, matchLen));
}

function explicitVarga(context: string): VargaType | undefined {
  const labels = [...context.matchAll(/\b(d\d{1,2}|navamsha|navamsa|dashamsha|dasamsa)\b/gi)];
  const label = labels.at(-1)?.[0]?.toUpperCase();
  if (!label) return;
  if (label.startsWith('NAV')) return 'D9';
  if (label.startsWith('DAS')) return 'D10';
  if ((VARGA_TYPES as readonly string[]).includes(label)) return label as VargaType;
}

function lordsOf(lagnaIndex: number, house: number): PlanetId[] {
  const sign = (lagnaIndex + house - 1) % 12;
  const result: PlanetId[] = [SIGN_LORDS[sign]!];
  if (sign === 7) result.push('ketu');
  if (sign === 10) result.push('rahu');
  return result;
}

const EXALT_SIGN_MAP: Record<PlanetId, number> = {
  sun: 0, moon: 1, mars: 9, mercury: 5, jupiter: 3, venus: 11, saturn: 6, rahu: 1, ketu: 7,
};
const DEBIL_SIGN_MAP: Record<PlanetId, number> = {
  sun: 6, moon: 7, mars: 3, mercury: 11, jupiter: 9, venus: 5, saturn: 0, rahu: 7, ketu: 1,
};

function buildRelationalGroundTruth(
  ws: ChartWorkspace,
  observedIds: Set<string>,
  engineSession?: EngineSession,
): RelationalGroundTruth {
  const validPlanetSigns = new Map<PlanetId, Set<string>>();
  const validPlanetHouses = new Map<PlanetId, Set<number>>();
  const d1StrictPlanetSigns = new Map<PlanetId, string>();
  const d1StrictPlanetHouses = new Map<PlanetId, number>();
  for (const p of PLANET_IDS) {
    validPlanetSigns.set(p, new Set());
    validPlanetHouses.set(p, new Set());
  }

  const lagnaFact = ws?.getFact?.('lagna.sign');
  const firstSign = ws.getFact('lord.house1')?.args.sign;
  const lagnaIndex = Number(lagnaFact?.args.signIndex ?? engineSession?.natal.lagna?.signIndex ??
    Math.max(0, SIGN_IDS.findIndex((s) => s === firstSign)));

  // 2. D1 natal & transit placements from ws
  for (const p of PLANET_IDS) {
    const pl = ws?.getFact?.(`placement.${p}`);
    if (pl) {
      if (pl.args.sign) {
        const sLower = String(pl.args.sign).toLowerCase();
        validPlanetSigns.get(p)!.add(sLower);
        d1StrictPlanetSigns.set(p, sLower);
      }
      if (pl.args.house) {
        const hNum = Number(pl.args.house);
        validPlanetHouses.get(p)!.add(hNum);
        d1StrictPlanetHouses.set(p, hNum);
      }
    }
    const tr = ws?.getFact?.(`transit.${p}`);
    if (tr) {
      if (tr.args.sign) validPlanetSigns.get(p)!.add(String(tr.args.sign).toLowerCase());
      if (tr.args.houseFromLagna) validPlanetHouses.get(p)!.add(Number(tr.args.houseFromLagna));
      if (tr.args.houseFromMoon) validPlanetHouses.get(p)!.add(Number(tr.args.houseFromMoon));
    }
  }

  // Fallback strict D1 from engineSession if workspace lacked placement facts
  if (engineSession) {
    for (const p of PLANET_IDS) {
      const g = engineSession.natal.grahas[p];
      if (!g) continue;
      if (!d1StrictPlanetSigns.has(p)) d1StrictPlanetSigns.set(p, g.sign.toLowerCase());
      if (!d1StrictPlanetHouses.has(p)) d1StrictPlanetHouses.set(p, g.houses.houseFromLagna);
      validPlanetSigns.get(p)!.add(g.sign.toLowerCase());
    }
  }

  // 3. EngineSession perspectives (Moon, Sun, AL, Paaka, Chalit) + observed Vargas
  if (engineSession?.natal.lagna) {
    const natal = engineSession.natal;
    const moonIdx = natal.grahas.moon.signIndex;
    const sunIdx = natal.grahas.sun.signIndex;
    const alIdx = engineSession.getArudhaPadas()[0]?.signIndex;
    const paakaIdx = natal.grahas[SIGN_LORDS[lagnaIndex]!]?.signIndex;

    const addRefHouses = (refSignIdx: number | undefined) => {
      if (refSignIdx === undefined) return;
      for (const p of PLANET_IDS) {
        const h = ((natal.grahas[p].signIndex - refSignIdx + 12) % 12) + 1;
        validPlanetHouses.get(p)!.add(h);
      }
    };
    addRefHouses(lagnaIndex);
    addRefHouses(moonIdx);
    addRefHouses(sunIdx);
    addRefHouses(alIdx);
    addRefHouses(paakaIdx);

    // Chalit house shifts
    try {
      const chalit = engineSession.getChalit();
      if (chalit) {
        for (const p of PLANET_IDS) {
          const lon = natal.grahas[p].lon;
          const b = chalit.bhavas.find((x) =>
            x.startLon <= x.endLon ? lon >= x.startLon && lon < x.endLon : lon >= x.startLon || lon < x.endLon,
          );
          if (b) validPlanetHouses.get(p)!.add(b.house);
        }
      }
    } catch {
      // ignore
    }

    // Any observed Varga chart (D2..D60)
    const observedVargas = new Set<VargaType>();
    for (const id of observedIds) {
      const m = id.match(/\b(d(?:2|3|4|5|6|7|8|9|10|11|12|16|20|24|27|30|40|45|60))\b/i);
      if (m) {
        const vt = m[1]!.toUpperCase() as VargaType;
        if ((VARGA_TYPES as readonly string[]).includes(vt)) observedVargas.add(vt);
      }
    }
    // Always include D9/D10 if convergence or arudha tools ran
    if (Array.from(observedIds).some((id) => id.startsWith('convergence.') || id.startsWith('kn_rao.'))) {
      observedVargas.add('D9');
      observedVargas.add('D10');
    }

    for (const vt of observedVargas) {
      const vc = engineSession.getVargaChart(vt);
      for (const pl of vc.placements) {
        validPlanetSigns.get(pl.planet)?.add(pl.sign.toLowerCase());
        validPlanetHouses.get(pl.planet)?.add(pl.house);
      }
    }
  }

  return {
    validPlanetSigns,
    validPlanetHouses,
    d1StrictPlanetSigns,
    d1StrictPlanetHouses,
    lagnaIndex,
  };
}

export function verifyComposedAnswer(
  answer: ComposedAnswer,
  observed: {
    ids: Set<string>;
    corpus: string;
    knowledgeIds?: Set<string>;
    references?: import('@astro/kb').PublishedReference[];
  },
  scannedWindows: TimingWindow[],
  ws: ChartWorkspace,
  options: VerifierOptions = {},
): VerifyResult {
  const errors: string[] = [];

  const parsed = ComposedAnswerSchema.safeParse(answer);
  if (!parsed.success) {
    errors.push(`Schema validation failed: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
    return { valid: false, errors };
  }

  // Guard against raw/nested JSON leaking into the prose `answer` field on any lane
  if (/^\s*(?:```(?:json)?\s*)?\{\s*"(?:responseType|headline|verdict|highlights|answer)"\s*:/i.test(answer.answer)) {
    errors.push('Answer field contains raw JSON instead of plain prose.');
    return { valid: false, errors };
  }

  const narrativeText = [
    answer.answer, answer.headline, answer.verdict?.label, answer.highlights?.engine,
    answer.highlights?.brake, answer.highlights?.nextMove, answer.uncertainty, answer.reflect,
    ...answer.timing.map((t) => t.summary), ...answer.because.map((b) => b.claim),
  ].filter(Boolean).join('\n');

  const attributionText = [narrativeText, ...answer.followUps].join('\n');
  if (CITATION_MARKERS.some((pattern) => pattern.test(attributionText))) {
    errors.push('Remove textual citations, URLs and locators. Use only observed referenceIds for attribution.');
  }
  const links = new Map(observed.references?.map((r) => [r.id, r]));
  for (const id of answer.referenceIds ?? []) {
    const ref = links.get(id);
    if (answer.responseType !== 'conceptual' || !ref || !observed.knowledgeIds?.has(ref.target)) {
      errors.push('Educational reference must match a displayed knowledge item.');
    }
  }
  for (const claim of answer.because) {
    for (const id of claim.referenceIds ?? []) {
      const ref = links.get(id);
      if (!ref?.target.startsWith('finding.') || !observed.ids.has(ref.target) || !claim.evidenceIds.includes(ref.target)) {
        errors.push('Reference does not match the observed finding cited for this claim.');
      }
    }
    if (claim.evidenceIds.length && claim.evidenceIds.every((id) => observed.knowledgeIds?.has(id) || links.has(id))) {
      errors.push('A personal claim needs chart evidence. Knowledge items and books explain principles only.');
    }
  }

  const lowerAnswer = narrativeText.toLowerCase();
  for (const banned of BANNED_ANSWER_PHRASES) {
    if (lowerAnswer.includes(banned)) {
      errors.push(`Answer contains banned certainty/fatalistic phrase "${banned}".`);
    }
  }

  if (answer.responseType === 'conversational') {
    if (answer.because.length || answer.timing.length || PERSONAL_CHART_REF_RE.test(narrativeText) ||
        (options.originalLane !== 'conversational' && EXPLICIT_PERSONAL_QUERY_RE.test(options.userQuestion ?? ''))) {
      errors.push('Personal chart answers require chart_reading with current evidence.');
    }
    return { valid: errors.length === 0, errors };
  }

  if (answer.responseType === 'conceptual') {
    const invitation = /^(would you like|shall (?:we|i)|do you want) (?:me to |to )?(?:check|explore|look at) [^.!?]+\?$/i.test(answer.reflect.trim());
    const statements = invitation ? narrativeText.slice(0, -answer.reflect.length) : narrativeText;
    if (options.originalLane === 'conceptual' &&
        (answer.because.length || answer.timing.length || PERSONAL_CHART_REF_RE.test(statements))) {
      errors.push('Conceptual answers cannot assert personal chart details or dates.');
    }
    if (options.originalLane && options.originalLane !== 'conceptual') {
      if (answer.because.length > 0 || answer.timing.length > 0) {
        errors.push('Conceptual self-downgrade cannot include personal chart receipts (because) or timing windows.');
      }
      if (PERSONAL_CHART_REF_RE.test(narrativeText)) {
        errors.push('Conceptual self-downgrade cannot reference "your chart/Lagna/Dasha".');
      }
      if (options.userQuestion && EXPLICIT_PERSONAL_QUERY_RE.test(options.userQuestion)) {
        errors.push('Query explicitly asks about user personal chart; cannot downgrade to conceptual.');
      }
    }
    return { valid: errors.length === 0, errors };
  }

  // Strict grounding checks for chart_reading
  if (!ws) {
    errors.push('chart_reading requires an active chart workspace; use responseType "conceptual" for general questions.');
    return { valid: false, errors };
  }
  if (answer.because.length === 0) {
    errors.push('chart_reading must include at least one grounded claim in "because".');
  }

  const missingAscendant = options.engineSession && (!options.engineSession.natal.lagna ||
    options.engineSession.natal.time.timeCertainty === 'unknown');
  if (missingAscendant && (answer.timing.length ||
      /\b(?:H\d{1,2}|\d{1,2}(?:st|nd|rd|th)\s+(?:house|lord)|house\s+\d+|D(?:[2-9]|\d\d))\b/i.test(narrativeText))) {
    errors.push('Birth time is unknown. Omit personal houses, divisional placements and timing windows.');
  }
  for (const m of narrativeText.matchAll(/\b(?:guarantee[ds]?|will (?:definitely|certainly)|certain to|destined to|inevitable)\b|\b\d{1,3}(?:\.\d+)?\s*(?:%|percent)\s*(?:chance|likely|probability|odds|certain|sure|confidence)/gi)) {
    if (!isNegatedContext(narrativeText, m.index!, m[0].length)) {
      errors.push('Avoid guarantees or unsupported event probabilities. Explain the conditions for the outcome.');
      break;
    }
  }

  const windowCorpus = scannedWindows
    .map((w) => `${w.id} ${w.lord} ${w.startUtc.slice(0, 10)} ${w.endUtc.slice(0, 10)} ${w.reason}`)
    .join(' ')
    .toLowerCase();
  const fullCorpus = `${observed.corpus} ${windowCorpus}`;
  const lowerQuestion = (options.userQuestion ?? '').toLowerCase();

  const skill = options.primarySkillId;
  if (/\b(?:you(?:['’]ll| will| are likely to) (?:get married|marry|lose your job|be fired|be laid off)|(?:your )?(?:marriage|wedding|layoff) (?:is certain|will happen|will take place))\b/i.test(narrativeText)) {
    errors.push('Explain the relationship or work theme without predicting a marriage or job loss.');
  }
  const career = options.convergenceReports?.find((r) => r.assessment && r.skillId === skill);
  const selected = new Set(answer.timing.map((t) => t.windowId));
  if (career) {
    if (answer.timing.length > 2 || answer.timing.length !== selected.size) {
      errors.push('Choose at most two distinct career windows.');
    }
    const unstable = career.assessment?.signals.some((s) => s.family === 'division' && s.status === 'unstable');
    if (unstable && answer.because.some((b) => b.facts?.some((f) => f.varga?.toUpperCase() === 'D10' &&
        (f.house || f.lordOfHouse)))) errors.push('Unstable D10 ascendant. Use only the sign at the supplied time.');
    if (CAREER_OUTCOMES.some((re) => re.test(narrativeText))) {
      errors.push('Career activity cannot predict a specific promotion, employer change or probability. Explain alternatives.');
    }
    for (const tw of answer.timing) {
      const phase = career.forwardTimeline?.phases.find((p) => p.id === tw.windowId);
      const carried = scannedWindows.some((w) => w.id === tw.windowId && w.reason === 'Previously computed window');
      if ((!phase && !carried) || phase?.assessment?.withholdTiming ||
          (phase && (tw.startUtc !== phase.startUtc || tw.endUtc !== phase.endUtc)) ||
          (options.requestedRange && (tw.startUtc < options.requestedRange.from || tw.endUtc > options.requestedRange.to))) {
        errors.push('Use only eligible career phases within the requested dates.');
      }
      if (phase?.conviction !== 'High' && /\b(peak window|peak period|certain success)\b/i.test(tw.summary)) {
        errors.push('This window does not support a peak label.');
      }
    }
    if (options.requestedRange) {
      if (/\b(peak window|peak period|certain success)\b/i.test([answer.headline, answer.answer, answer.verdict?.label].join(' ')) &&
          !career.forwardTimeline?.phases.some((p) => selected.has(p.id) && p.conviction === 'High')) {
        errors.push('No selected career period supports a peak label.');
      }
      for (const { ym } of namedMonths(narrativeText)) {
        if (!answer.timing.some((t) => t.startUtc.slice(0, 7) <= ym && ym <= t.endUtc.slice(0, 7))) {
          errors.push('Ground the forecast month in a selected career window.');
        }
      }
      for (const date of explicitDates(narrativeText)) {
        if (!answer.timing.some((t) => t.startUtc <= date && date <= t.endUtc)) {
          errors.push('A career forecast date must belong to a selected career window.');
        }
      }
    }
  }

  // 1. Check evidence IDs (with safe stray-ID pruning ONLY if every claim still retains >=1 valid observed ID)
  let hadPrunableStrayId = false;
  const repairedBecause = answer.because.map((b) => ({
    ...b,
    evidenceIds: [...b.evidenceIds],
  }));

  for (let i = 0; i < answer.because.length; i++) {
    const b = answer.because[i]!;
    if (b.evidenceIds.length === 0) {
      errors.push(`Claim "${b.claim.slice(0, 48)}" must include at least one observed evidenceId.`);
      continue;
    }
    const validIds: string[] = [];
    const invalidIds: string[] = [];
    for (const eid of b.evidenceIds) {
      if (skill && /^(timeline|convergence)\./.test(eid) && eid.split('.')[1] !== skill) {
        errors.push('Claim cites evidence for another topic.');
      }
      if (career && eid.startsWith('timeline.')) {
        const window = answer.timing.find((t) => t.windowId === eid);
        if (!window || explicitDates(b.claim).some((d) => d < window.startUtc || d > window.endUtc) ||
            namedMonths(b.claim).some(({ ym }) => ym < window.startUtc.slice(0, 7) || ym > window.endUtc.slice(0, 7))) {
          errors.push('Claim cites a different career window.');
        }
      }
      if (observed.ids.has(eid)) {
        validIds.push(eid);
        continue;
      }
      invalidIds.push(eid);
    }

    if (invalidIds.length > 0) {
      if (validIds.length > 0) {
        // Prune stray typo ID cleanly since claim is still grounded by valid observed IDs
        repairedBecause[i]!.evidenceIds = validIds;
        hadPrunableStrayId = true;
      } else {
        const sampleValid = Array.from(observed.ids).slice(0, 6).join(', ');
        for (const eid of invalidIds) {
          errors.push(
            `Evidence ID "${eid}" was not observed in tool outputs.${sampleValid ? ` Use observed IDs such as: ${sampleValid}` : ''}`,
          );
        }
      }
    }
  }

  // 2. Check timing windows come strictly from window_scan
  for (const tw of answer.timing) {
    if (skill && tw.windowId.startsWith('timeline.') && tw.windowId.split('.')[1] !== skill) {
      errors.push('Timing window belongs to another topic.');
    }
    const match = scannedWindows.find((w) => w.id === tw.windowId);
    if (!match) {
      errors.push(`Timing window "${tw.windowId}" did not come from window_scan.`);
    } else if (
      tw.startUtc !== match.startUtc.slice(0, 10) ||
      tw.endUtc !== match.endUtc.slice(0, 10)
    ) {
      errors.push(`Timing dates for "${tw.windowId}" were altered from window_scan output.`);
    } else if (options.requestedRange && (tw.startUtc < options.requestedRange.from || tw.endUtc > options.requestedRange.to)) {
      errors.push(`Timing window "${tw.windowId}" falls outside the requested period.`);
    }
  }

  // Check exact days even when the model spells out the month.
  for (const d of explicitDates(narrativeText)) {
    if (!fullCorpus.includes(d)) {
      errors.push(`Date "${d}" in answer does not appear in observed tool outputs or window_scan.`);
    }
  }
  for (const tw of answer.timing) {
    if (explicitDates(tw.summary).some((d) => d < tw.startUtc || d > tw.endUtc) ||
        namedMonths(tw.summary).some(({ ym }) => ym < tw.startUtc.slice(0, 7) || ym > tw.endUtc.slice(0, 7))) {
      errors.push(`Timing summary for "${tw.windowId}" gives a date outside that window.`);
    }
  }

  // A month can be supported by a dated result or by a window spanning that month.
  const observedRanges: Array<{ startYm: string; endYm: string }> = [];
  for (const w of scannedWindows) {
    observedRanges.push({ startYm: w.startUtc.slice(0, 7), endYm: w.endUtc.slice(0, 7) });
  }
  for (const m of fullCorpus.matchAll(/\b(\d{4}-\d{2})-\d{2}\.\.(\d{4}-\d{2})-\d{2}\b/g)) {
    observedRanges.push({ startYm: m[1]!, endYm: m[2]! });
  }
  const observedSingleYms = new Set<string>();
  for (const m of fullCorpus.matchAll(/\b(\d{4}-\d{2})-\d{2}\b/g)) {
    observedSingleYms.add(m[1]!);
  }
  for (const { label, ym } of namedMonths(narrativeText)) {
    const grounded =
      observedSingleYms.has(ym) ||
      observedRanges.some((r) => ym >= r.startYm && ym <= r.endYm) ||
      fullCorpus.includes(label.toLowerCase());
    if (!grounded) {
      errors.push(`Timeline month "${label}" (${ym}) is outside observed Dasha/transit/Varshaphal windows.`);
    }
  }

  // 4. Negation-aware planet & sign grounding checks across answer, headline, and highlights
  for (const planet of PLANET_IDS) {
    const re = new RegExp(`\\b${planet}\\b`, 'gi');
    const matches = Array.from(narrativeText.matchAll(re));
    if (matches.length === 0) continue;
    if (fullCorpus.includes(planet)) continue;

    // Allow mentioning a planet asked in userQuestion ONLY if every mention in answer is explicitly negated
    const askedByUser = new RegExp(`\\b${planet}\\b`, 'i').test(lowerQuestion);
    const allNegated = askedByUser && matches.every((m) => isNegatedContext(narrativeText, m.index ?? 0, m[0].length));
    if (!allNegated) {
      errors.push(`Planet "${planet}" mentioned in answer was not observed in tool outputs.`);
    }
  }

  for (const sign of SIGN_IDS) {
    const re = new RegExp(`\\b${sign}\\b`, 'gi');
    const matches = Array.from(narrativeText.matchAll(re));
    if (matches.length === 0) continue;
    if (fullCorpus.includes(sign)) continue;

    const askedByUser = new RegExp(`\\b${sign}\\b`, 'i').test(lowerQuestion);
    const allNegated = askedByUser && matches.every((m) => isNegatedContext(narrativeText, m.index ?? 0, m[0].length));
    if (!allNegated) {
      errors.push(`Sign "${sign}" mentioned in answer was not observed in tool outputs.`);
    }
  }

  // 5. Relational Tuple Verification (Catches "Mars in Aries" even when "Mars" and "Aries" both appear separately!)
  const truth = buildRelationalGroundTruth(ws, observed.ids, options.engineSession);

  // 5.0 Exact verification of structured because[].facts[] tuples (zero regex ambiguity)
  for (const b of answer.because) {
    if (!b.facts || b.facts.length === 0) continue;
    for (const f of b.facts) {
      const vt = (f.varga ?? 'D1').toUpperCase() as VargaType;
      const pLower = f.planet?.toLowerCase() as PlanetId | undefined;
      const sLower = f.sign?.toLowerCase();

      if (!pLower || !PLANET_IDS.includes(pLower) || !(VARGA_TYPES as readonly string[]).includes(vt)) {
        errors.push('Structured tuple error: use a known planet and supported Varga ID.');
        continue;
      }
      if (missingAscendant && (vt !== 'D1' || f.house !== undefined || f.lordOfHouse !== undefined)) {
        errors.push('Structured tuple error: only sign placements are available without an ascendant.');
        continue;
      }
      const chart = vt === 'D1' ? undefined : options.engineSession?.getVargaChart(vt);
      if (vt !== 'D1' && !chart) {
        errors.push(`Structured tuple error: cannot check ${vt} without a chart.`);
        continue;
      }
      const pos = chart?.placements.find((pl) => pl.planet === pLower);
      const sign = chart ? pos?.sign.toLowerCase() : truth.d1StrictPlanetSigns.get(pLower);
      const house = chart ? pos?.house : truth.d1StrictPlanetHouses.get(pLower);
      if (f.lordOfHouse !== undefined && !lordsOf(chart?.lagnaSignIndex ?? truth.lagnaIndex, f.lordOfHouse).includes(pLower)) {
        errors.push(`Structured tuple error: ${pLower} does not rule ${vt} H${f.lordOfHouse}.`);
      }
      if (sLower && sLower !== sign) {
        errors.push(`Structured tuple error: ${vt} ${pLower} sign is ${sign ?? 'unavailable'}.`);
      }
      if (f.house !== undefined && f.house !== house) {
        errors.push(`Structured tuple error: ${vt} ${pLower} house is ${house ?? 'unavailable'}.`);
      }
    }
  }

  const textToValidate = narrativeText;

  // 5a. "<Planet> [is] [placed|sits|positioned|transiting] in <Sign>" (perspective-scoped D1 vs D9/Transit)
  const planetInSignRe =
    /\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\s+(?:is\s+)?(?:sits\s+|placed\s+|positioned\s+|located\s+|transiting\s+)?in\s+(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/gi;
  for (const m of textToValidate.matchAll(planetInSignRe)) {
    const idx = m.index ?? 0;
    if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
    const p = m[1]!.toLowerCase() as PlanetId;
    const s = m[2]!.toLowerCase();
    const isNonD1 = hasNonD1PerspectiveQualifier(textToValidate, idx, m[0].length);
    const varga = explicitVarga(placementContext(textToValidate, idx, m[0].length));
    if (varga && varga !== 'D1' && options.engineSession) {
      const pos = options.engineSession.getVargaChart(varga).placements.find((pl) => pl.planet === p);
      if (pos?.sign.toLowerCase() !== s) errors.push(`Relational placement error (${varga}): ${p} occupies ${pos?.sign}.`);
      continue;
    }
    if ((!isNonD1 || varga === 'D1') && truth.d1StrictPlanetSigns.has(p)) {
      const actualD1 = truth.d1StrictPlanetSigns.get(p)!;
      if (s !== actualD1) {
        errors.push(
          `Relational placement error (D1): unqualified "${p} in ${s}" contradicts natal D1 placement (${p} is in ${actualD1} in D1).`,
        );
      }
      continue;
    }
    const allowed = truth.validPlanetSigns.get(p);
    if (allowed && allowed.size > 0 && !allowed.has(s)) {
      errors.push(
        `Relational placement error: "${p} in ${s}" contradicts chart facts (${p} occupies [${Array.from(allowed).join(', ')}]).`,
      );
    }
  }

  // 5b. "<Planet> [is] [placed|sits|positioned|occupies] [in] [your|the] <N>th house" (perspective-scoped)
  const planetInHouseRe =
    /\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\s+(?:is\s+)?(?:sits\s+|placed\s+|positioned\s+|located\s+|occupies\s+)?(?:in\s+)?(?:the\s+|your\s+)?(?:(\d{1,2})(?:st|nd|rd|th)?\s+house|(?:house\s*|h)(\d{1,2}))\b/gi;
  for (const m of textToValidate.matchAll(planetInHouseRe)) {
    const idx = m.index ?? 0;
    if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
    const p = m[1]!.toLowerCase() as PlanetId;
    const h = Number(m[2] ?? m[3]);
    if (h < 1 || h > 12) continue;
    const isNonD1 = hasNonD1PerspectiveQualifier(textToValidate, idx, m[0].length);
    const varga = explicitVarga(placementContext(textToValidate, idx, m[0].length));
    if (varga && varga !== 'D1' && options.engineSession) {
      const pos = options.engineSession.getVargaChart(varga).placements.find((pl) => pl.planet === p);
      if (pos?.house !== h) errors.push(`Relational house error (${varga}): ${p} occupies H${pos?.house}.`);
      continue;
    }
    if ((!isNonD1 || varga === 'D1') && truth.d1StrictPlanetHouses.has(p)) {
      const actualD1H = truth.d1StrictPlanetHouses.get(p)!;
      if (h !== actualD1H) {
        errors.push(
          `Relational house error (D1): unqualified "${p} in house ${h}" contradicts natal D1 house (${p} occupies house ${actualD1H} in D1; qualify perspective if referring to D9/Chalit/Transit/Moon).`,
        );
      }
      continue;
    }
    const allowed = truth.validPlanetHouses.get(p);
    if (allowed && allowed.size > 0 && !allowed.has(h)) {
      errors.push(
        `Relational house error: "${p} in house ${h}" contradicts chart placements for ${p} (valid houses: [${Array.from(allowed).join(', ')}]).`,
      );
    }
  }

  // 5c. "<N>th [house] lord [is] <Planet>"
  const houseLordRe =
    /\b(\d{1,2})(?:st|nd|rd|th)\s+(?:house\s+)?lord\s+(?:is\s+)?(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\b/gi;
  for (const m of textToValidate.matchAll(houseLordRe)) {
    if (isNegatedContext(textToValidate, m.index ?? 0, m[0].length)) continue;
    const h = Number(m[1]);
    const p = m[2]!.toLowerCase() as PlanetId;
    if (h < 1 || h > 12) continue;
    const context = placementContext(textToValidate, m.index!, m[0].length);
    const varga = explicitVarga(context);
    if (!varga && NON_D1_PERSPECTIVE_RE.test(context)) continue;
    const lagna = varga && varga !== 'D1' ? options.engineSession?.getVargaChart(varga).lagnaSignIndex : truth.lagnaIndex;
    if (lagna === undefined) continue;
    const allowed = lordsOf(lagna, h);
    if (!allowed.includes(p)) {
      errors.push(
        `Relational lordship error: "${h}th lord ${p}" is wrong for this Lagna (actual lord: [${Array.from(allowed).join(', ')}]).`,
      );
    }
  }

  // Check the named period level. An adjacent sub-period never overrides its parent.
  const currentDashaRe =
    /\b(?:(?:current|active)\s+(?:vimshottari\s+)?(maha|antar|pratyantar)\s*dasha\s*(?:is|:)\s*|(?:currently\s+(?:in|running)|you(?:'re| are)\s+(?:in|running))\s+(?:the\s+)?)(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)(?:\s+(maha|antar|pratyantar)?\s*dasha)?\b/gi;
  for (const m of textToValidate.matchAll(currentDashaRe)) {
    const idx = m.index!;
    if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
    if (!m[1] && !/dasha$/i.test(m[0])) continue;
    const context = placementContext(textToValidate, idx, m[0].length);
    if (/\b(yogini|chara|narayana|ashtottari|kalachakra|shoola|sudarshana)\b/i.test(context)) continue;
    const level = (m[1] ?? m[3] ?? 'maha').toLowerCase();
    const actual = ws.getFact('dasha.current.' + level)?.value;
    const label = level === 'maha' ? 'Mahadasha' : level === 'antar' ? 'Antardasha' : 'Pratyantardasha';
    if (missingAscendant || !actual || m[2]!.toLowerCase() !== String(actual).toLowerCase()) {
      errors.push('Active ' + label + ' error: ' + (missingAscendant || !actual
        ? 'the current lord is unavailable.' : 'the current Vimshottari lord is ' + actual + '.'));
    }
  }

  const signs = SIGN_IDS.join('|');
  const risingSign = new RegExp(
    '\\b(?:(?:ascendant|lagna|rising sign)\\s*(?:is\\s+|:\\s*|in\\s+)?(' + signs + ')|(' + signs + ')\\s+(?:lagna|ascendant|rising))\\b', 'gi',
  );
  for (const m of textToValidate.matchAll(risingSign)) {
    if (isNegatedContext(textToValidate, m.index!, m[0].length)) continue;
    const context = placementContext(textToValidate, m.index!, m[0].length);
    const varga = explicitVarga(context);
    if (!varga && NON_D1_PERSPECTIVE_RE.test(context)) continue;
    const index = varga && varga !== 'D1' ? options.engineSession?.getVargaChart(varga).lagnaSignIndex : truth.lagnaIndex;
    if (missingAscendant || index === undefined || SIGN_IDS[index] !== (m[1] ?? m[2])!.toLowerCase()) {
      errors.push('Ascendant error: ' + (missingAscendant || index === undefined
        ? 'rising sign is unavailable.' : (varga ?? 'D1') + ' rises in ' + SIGN_IDS[index] + '.'));
    }
  }

  // 5e. Unqualified D1 Dignity Checker (exalted / debilitated assertions against actual D1 sign)
  const dignityRe = /\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\s+(?:is\s+|sits\s+)?(exalted|debilitated)\b/gi;
  for (const m of textToValidate.matchAll(dignityRe)) {
    const idx = m.index ?? 0;
    if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
    if (hasNonD1PerspectiveQualifier(textToValidate, idx, m[0].length)) continue;
    const p = m[1]!.toLowerCase() as PlanetId;
    const claimed = m[2]!.toLowerCase();
    const actualSignName = truth.d1StrictPlanetSigns.get(p);
    if (!actualSignName) continue;
    const actualSignIdx = SIGN_IDS.findIndex((s) => s === actualSignName);
    if (actualSignIdx < 0) continue;
    if (claimed === 'exalted' && EXALT_SIGN_MAP[p] !== actualSignIdx) {
      errors.push(
        `D1 dignity error: claimed ${p} is exalted, but in D1 ${p} occupies ${actualSignName} (exalted only in ${SIGN_IDS[EXALT_SIGN_MAP[p]]}).`,
      );
    } else if (claimed === 'debilitated' && DEBIL_SIGN_MAP[p] !== actualSignIdx) {
      errors.push(
        `D1 dignity error: claimed ${p} is debilitated, but in D1 ${p} occupies ${actualSignName} (debilitated only in ${SIGN_IDS[DEBIL_SIGN_MAP[p]]}).`,
      );
    }
  }

  // 6. Deterministic Jyotish Policy Auditor
  const roleProfiles = getFunctionalRolesForLagna(truth.lagnaIndex, options.engineSession?.isWaxingMoon);
  const yogakaraka = roleProfiles.find((r) => r.role === 'yogakaraka')?.planet ?? null;
  const functionalMalefics = roleProfiles.filter((r) => r.role === 'functional_malefic').map((r) => r.planet);
  const marakas = roleProfiles.filter((r) => r.isMaraka).map((r) => r.planet);

  // 6a. Yogakaraka accuracy check
  if (yogakaraka) {
    const ykMaleficRe = new RegExp(`\\b${yogakaraka}\\b[^.]{0,36}\\bfunctional\\s+malefic\\b`, 'i');
    if (!missingAscendant && ykMaleficRe.test(narrativeText)) {
      errors.push(
        `Jyotish logic error: ${yogakaraka} is this Lagna's Yogakaraka, NOT a functional malefic.`,
      );
    }
  }

  // 6b. Gemstone Safety Gate (block recommending gemstones for Functional Malefics or Marakas)
  const forbiddenGemPlanets = new Set<PlanetId>([
    ...functionalMalefics,
    ...marakas,
    ...(options.convergenceReports ?? []).flatMap((r) => r.forbiddenGemstonePlanets),
  ]);
  for (const g of GEMSTONE_TO_PLANET) {
    if (!missingAscendant && !forbiddenGemPlanets.has(g.planet)) continue;
    for (const m of narrativeText.matchAll(g.re)) {
      const idx = m.index ?? 0;
      const windowAround = placementContext(narrativeText, idx, m[0].length);
      if (GEM_RECOMMEND_RE.test(windowAround) && !isNegatedContext(narrativeText, idx, m[0].length)) {
        errors.push(
          missingAscendant ? 'A gemstone recommendation requires a known ascendant.' :
          `Rule-safe remedy violation: ${g.label} cannot be recommended because ${g.planet} is a Functional Malefic/Maraka for this Lagna.`,
        );
      }
    }
  }

  // 6c. Mandatory Critical MUST_DISCLOSE Gate (Bhanga cancellation, Subordination Law, Dwi-Janma, Shoola shields, Birth Time Certainty)
  const combinedDisclosureText = `${narrativeText} ${answer.uncertainty}`.toLowerCase();
  for (const rep of options.convergenceReports ?? []) {
    for (const item of rep.mustDisclose) {
      if (item.severity !== 'critical') continue;
      const mentioned = item.keywords.some((kw) => combinedDisclosureText.includes(kw.toLowerCase()));
      if (!mentioned) {
        errors.push(`Missing critical disclosure (${item.code}): ${item.summary}`);
      }
    }
  }

  const timeCert = options.engineSession?.natal.time.timeCertainty;
  if (timeCert === 'approx' || timeCert === 'unknown') {
    const disclosed = /\b(approximate|approx|uncertain|birth\s*time|exact\s*time|rectif|minute|cusp)\b/i.test(
      combinedDisclosureText,
    );
    if (!disclosed) {
      errors.push(
        `Missing critical disclosure (birth_time_certainty): chart birth time is marked "${timeCert}" — mention birth-time sensitivity in uncertainty or answer.`,
      );
    }
  }

  // 6d. Convergence-to-Verdict Calibration Gate
  const ceiling = confidenceCeiling(answer, options);
  if (answer.verdict?.confidence && ceiling !== 'High' &&
      (answer.verdict.confidence === 'High' || (ceiling === 'Conditional' && answer.verdict.confidence === 'Moderate'))) {
    errors.push(`Confidence calibration error: the evidence supports at most ${ceiling} confidence.`);
  }

  const valid = errors.length === 0;
  return {
    valid,
    errors,
    ...(valid && hadPrunableStrayId ? { repairedAnswer: { ...answer, because: repairedBecause } } : {}),
  };
}

/**
 * Deterministic $0 auto-repair applied in loop.ts ONLY when verifyComposedAnswer fails.
 * Mechanically fixes stray evidence IDs, snapped timing window dates, overclaimed confidence,
 * and missing critical disclosures before escalating to an LLM JSON-patch retry.
 */
export function autoRepairComposedAnswer(
  answer: ComposedAnswer,
  observed: { ids: Set<string>; corpus: string },
  scannedWindows: TimingWindow[],
  ws: ChartWorkspace,
  options: VerifierOptions = {},
): { repaired: ComposedAnswer; changed: boolean } {
  if (answer.responseType !== 'chart_reading') {
    return { repaired: answer, changed: false };
  }

  let changed = false;
  const repaired: ComposedAnswer = {
    ...answer,
    because: answer.because.map((b) => ({
      ...b,
      evidenceIds: [...b.evidenceIds],
      ...(b.facts ? { facts: [...b.facts] } : {}),
    })),
    timing: answer.timing.map((t) => ({ ...t })),
    ...(answer.verdict ? { verdict: { ...answer.verdict } } : {}),
  };

  // Keep ungrounded claims and unknown windows visible to the retry instead of silently
  // accepting the same prediction once its supporting detail has been dropped.
  for (const b of repaired.because) {
    const validIds = b.evidenceIds.filter((id) => observed.ids.has(id));
    if (validIds.length && validIds.length < b.evidenceIds.length) {
      b.evidenceIds = validIds;
      changed = true;
    }
  }
  for (const tw of repaired.timing) {
    const match = scannedWindows.find((w) => w.id === tw.windowId);
    if (!match) continue;
    const start = match.startUtc.slice(0, 10);
    const end = match.endUtc.slice(0, 10);
    if (tw.startUtc !== start || tw.endUtc !== end) {
      tw.startUtc = start;
      tw.endUtc = end;
      changed = true;
    }
  }

  const ceiling = confidenceCeiling(answer, options);
  if (repaired.verdict && ceiling !== 'High' &&
      (repaired.verdict.confidence === 'High' || (ceiling === 'Conditional' && repaired.verdict.confidence !== 'Conditional'))) {
    repaired.verdict.confidence = ceiling;
    changed = true;
  }

  // 4. Deterministically inject missing critical disclosures / birth-time certainty into uncertainty
  const combinedText = `${repaired.answer} ${repaired.headline ?? ''} ${repaired.uncertainty}`.toLowerCase();
  const appendedDisclosures: string[] = [];
  for (const rep of options.convergenceReports ?? []) {
    for (const item of rep.mustDisclose) {
      if (item.severity !== 'critical') continue;
      if (!item.keywords.some((kw) => combinedText.includes(kw.toLowerCase()))) {
        appendedDisclosures.push(item.summary);
      }
    }
  }
  const timeCert = options.engineSession?.natal.time.timeCertainty;
  if (
    (timeCert === 'approx' || timeCert === 'unknown') &&
    !/\b(approximate|approx|uncertain|birth\s*time|exact\s*time|rectif|minute|cusp)\b/i.test(combinedText)
  ) {
    appendedDisclosures.push(
      timeCert === 'unknown'
        ? 'Without a known birth time, sign positions are tentative and I cannot reliably determine houses or event timing.'
        : 'Your birth time is approximate. House placements and divisional charts near a boundary may change.',
    );
  }
  if (appendedDisclosures.length > 0) {
    const addition = appendedDisclosures.join(' ');
    repaired.uncertainty = repaired.uncertainty ? `${repaired.uncertainty} ${addition}` : addition;
    changed = true;
  }

  return { repaired, changed };
}
