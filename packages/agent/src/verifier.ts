import { VARGA_TYPES, type VargaType } from '@astro/engine';
import { PLANET_IDS, SIGN_IDS, SIGN_LORDS, type ChartWorkspace, type PlanetId } from '@astro/facts';
import {
  getFunctionalRolesForLagna,
  type DomainConvergenceReport,
  type EngineSession,
  type TimingWindow,
} from '@astro/tools';
import { ComposedAnswerSchema, type ComposedAnswer } from './types.js';

export interface VerifyResult {
  valid: boolean;
  errors: string[];
  repairedAnswer?: ComposedAnswer;
}

export interface VerifierOptions {
  engineSession?: EngineSession;
  userQuestion?: string;
  convergenceReports?: DomainConvergenceReport[];
  originalLane?: string;
}

const PERSONAL_CHART_REF_RE =
  /\b(your\s+(?:birth\s+)?(?:chart|kundli|lagna|ascendant|rashi|moon|sun|dasha|mahadasha|antardasha|navamsha|d9|d10|yogakaraka|\d+(?:st|nd|rd|th)\s+(?:house|lord))|in\s+your\s+chart|for\s+your\s+lagna)\b/i;

const EXPLICIT_PERSONAL_QUERY_RE =
  /\b(my\s+(?:birth\s+)?(?:chart|kundli|lagna|ascendant|dasha|mahadasha|antardasha|marriage|career|job|horoscope|planets?|house)|in\s+my\s+chart|am\s+i\s+in)\b/i;

// Keep strict evidence grounding while allowing candid, high-precision analytical phrasing
// (block only abusive fatalistic language).
const BANNED_ANSWER_PHRASES = [
  'destined to die',
  'cursed',
  'doomed',
  'you will die on',
];

const NEGATION_PREFIX_RE =
  /\b(not|no|never|isn'?t|aren'?t|wasn'?t|without|absent|free of|neither|nor|rather than|instead of|avoid|don'?t|do not|contraindicated|skip|harmful|caution against)\b/i;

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
  const before = text.slice(Math.max(0, matchIndex - 42), matchIndex);
  const after = text.slice(matchIndex + matchLen, Math.min(text.length, matchIndex + matchLen + 28));
  return NEGATION_PREFIX_RE.test(before) || /\b(is not|are not|isn't|absent|avoided|contraindicated)\b/i.test(after);
}

interface RelationalGroundTruth {
  validPlanetSigns: Map<PlanetId, Set<string>>;
  validPlanetHouses: Map<PlanetId, Set<number>>;
  d1StrictPlanetSigns: Map<PlanetId, string>;
  d1StrictPlanetHouses: Map<PlanetId, number>;
  validHouseLords: Map<number, Set<PlanetId>>;
  lagnaIndex: number;
}

const NON_D1_PERSPECTIVE_RE =
  /\b(d(?:2|3|4|5|6|7|8|9|10|11|12|16|20|24|27|30|40|45|60)|navamsha|navamsa|dashamsha|dasamsa|saptamsha|chaturthamsha|dwadasamsha|chalit|bhava\s+chalit|kp\s+cusp|cuspal|placidus|in\s+transit|transiting|gochar|from\s+moon|from\s+the\s+moon|chandra\s+lagna|from\s+arudha|arudha|paaka\s+lagna|surya\s+lagna|varshaphal|tajaka|muntha|annual\s+chart|solar\s+return|64th\s+navamsha|22nd\s+drekkana)\b/i;

function hasNonD1PerspectiveQualifier(text: string, matchIndex: number, matchLen: number): boolean {
  const ctx = text.slice(Math.max(0, matchIndex - 70), Math.min(text.length, matchIndex + matchLen + 45));
  return NON_D1_PERSPECTIVE_RE.test(ctx);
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
  const validHouseLords = new Map<number, Set<PlanetId>>();

  for (const p of PLANET_IDS) {
    validPlanetSigns.set(p, new Set());
    validPlanetHouses.set(p, new Set());
  }
  for (let h = 1; h <= 12; h++) {
    validHouseLords.set(h, new Set());
  }

  const lagnaFact = ws?.getFact?.('lagna.sign');
  const lagnaIndex = Number(lagnaFact?.args.signIndex ?? engineSession?.natal.lagna?.signIndex ?? 0);

  // 1. D1 whole-sign house lords (including co-lords Ketu/Scorpio, Rahu/Aquarius)
  const addLordsForLagna = (lIdx: number) => {
    for (let h = 1; h <= 12; h++) {
      const sIdx = (lIdx + h - 1) % 12;
      validHouseLords.get(h)!.add(SIGN_LORDS[sIdx]!);
      if (sIdx === 7) validHouseLords.get(h)!.add('ketu');
      if (sIdx === 10) validHouseLords.get(h)!.add('rahu');
    }
  };
  addLordsForLagna(lagnaIndex);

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
  if (engineSession) {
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
      addLordsForLagna(vc.lagnaSignIndex);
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
    validHouseLords,
    lagnaIndex,
  };
}

export function verifyComposedAnswer(
  answer: ComposedAnswer,
  observed: { ids: Set<string>; corpus: string },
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

  const cardExtras = [
    answer.headline ?? '',
    answer.highlights?.engine ?? '',
    answer.highlights?.brake ?? '',
    answer.highlights?.nextMove ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const narrativeText = `${answer.answer}${cardExtras ? ` ${cardExtras}` : ''}`;

  const lowerAnswer = narrativeText.toLowerCase();
  for (const banned of BANNED_ANSWER_PHRASES) {
    if (lowerAnswer.includes(banned)) {
      errors.push(`Answer contains banned certainty/fatalistic phrase "${banned}".`);
    }
  }

  if (answer.responseType === 'conversational') {
    return { valid: errors.length === 0, errors };
  }

  if (answer.responseType === 'conceptual') {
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

  const windowCorpus = scannedWindows
    .map((w) => `${w.id} ${w.lord} ${w.startUtc.slice(0, 10)} ${w.endUtc.slice(0, 10)} ${w.reason}`)
    .join(' ')
    .toLowerCase();
  const fullCorpus = `${observed.corpus} ${windowCorpus}`;
  const lowerQuestion = (options.userQuestion ?? '').toLowerCase();

  // 1. Check evidence IDs (with safe stray-ID pruning ONLY if every claim still retains >=1 valid observed ID)
  let hadPrunableStrayId = false;
  const repairedBecause = answer.because.map((b) => ({
    claim: b.claim,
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
      if (observed.ids.has(eid)) {
        validIds.push(eid);
        continue;
      }
      const inFacts = Boolean(ws.getFact(eid));
      const inFindings = Boolean(
        ws.db.prepare('SELECT id FROM finding WHERE id = ? OR rule_id = ?').get(eid, eid),
      );
      const inPeriods = Boolean(ws.db.prepare('SELECT id FROM period WHERE id = ?').get(eid));
      if (inFacts || inFindings || inPeriods) {
        validIds.push(eid);
      } else {
        invalidIds.push(eid);
      }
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
    const match = scannedWindows.find((w) => w.id === tw.windowId);
    if (!match) {
      errors.push(`Timing window "${tw.windowId}" did not come from window_scan.`);
    } else if (
      tw.startUtc.slice(0, 10) !== match.startUtc.slice(0, 10) ||
      tw.endUtc.slice(0, 10) !== match.endUtc.slice(0, 10)
    ) {
      errors.push(`Timing dates for "${tw.windowId}" were altered from window_scan output.`);
    }
  }

  // 3. Check any explicit YYYY-MM-DD dates in answer text
  const datesInText = answer.answer.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  for (const d of datesInText) {
    if (!fullCorpus.includes(d)) {
      errors.push(`Date "${d}" in answer does not appear in observed tool outputs or window_scan.`);
    }
  }

  // 3b. Month+Year Grounding Check (catches invented "December 2029" while allowing human-friendly months inside observed ranges!)
  const MONTH_NAME_TO_NUM: Record<string, string> = {
    january: '01', jan: '01',
    february: '02', feb: '02',
    march: '03', mar: '03',
    april: '04', apr: '04',
    may: '05',
    june: '06', jun: '06',
    july: '07', jul: '07',
    august: '08', aug: '08',
    september: '09', sep: '09', sept: '09',
    october: '10', oct: '10',
    november: '11', nov: '11',
    december: '12', dec: '12',
  };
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
  if (observedRanges.length > 0 || observedSingleYms.size > 0) {
    const monthYearRe =
      /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)\.?\s+(20\d{2}|19\d{2})\b/gi;
    for (const m of answer.answer.matchAll(monthYearRe)) {
      const mKey = m[1]!.toLowerCase();
      const yr = m[2]!;
      const ym = `${yr}-${MONTH_NAME_TO_NUM[mKey]!}`;
      if (lowerQuestion.includes(m[0].toLowerCase()) || lowerQuestion.includes(yr)) {
        // If user explicitly asked about that year, only reject if NOT in any observed range/date AND we observed ranges for other years
        const insideAny =
          observedSingleYms.has(ym) ||
          observedRanges.some((r) => ym >= r.startYm && ym <= r.endYm);
        if (!insideAny && observedRanges.some((r) => r.startYm.slice(0, 4) === yr || r.endYm.slice(0, 4) === yr)) {
          // Year was scanned, allow approximate narration within the asked year
          continue;
        }
      }
      const grounded =
        observedSingleYms.has(ym) ||
        observedRanges.some((r) => ym >= r.startYm && ym <= r.endYm) ||
        fullCorpus.includes(m[0].toLowerCase());
      if (!grounded) {
        errors.push(
          `Timeline month "${m[0]}" (${ym}) is outside observed Dasha/transit/Varshaphal windows.`,
        );
      }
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

      if (f.lordOfHouse !== undefined && pLower && PLANET_IDS.includes(pLower)) {
        if (vt === 'D1') {
          const allowed = truth.validHouseLords.get(f.lordOfHouse);
          if (allowed && allowed.size > 0 && !allowed.has(pLower)) {
            errors.push(`Structured tuple error: D1 H${f.lordOfHouse} lord is not ${pLower}.`);
          }
        } else if (options.engineSession && (VARGA_TYPES as readonly string[]).includes(vt)) {
          const vc = options.engineSession.getVargaChart(vt);
          const sIdx = (vc.lagnaSignIndex + f.lordOfHouse - 1) % 12;
          const expectedLord = SIGN_LORDS[sIdx]!;
          const coLord = sIdx === 7 ? 'ketu' : sIdx === 10 ? 'rahu' : null;
          if (pLower !== expectedLord && pLower !== coLord) {
            errors.push(`Structured tuple error: ${vt} H${f.lordOfHouse} lord is ${expectedLord}, not ${pLower}.`);
          }
        }
      }

      if (pLower && PLANET_IDS.includes(pLower) && (sLower || f.house !== undefined)) {
        if (vt === 'D1') {
          const actualSign = truth.d1StrictPlanetSigns.get(pLower);
          const actualHouse = truth.d1StrictPlanetHouses.get(pLower);
          if (sLower && actualSign && sLower !== actualSign) {
            errors.push(`Structured tuple error: D1 ${pLower} is in ${actualSign}, not ${sLower}.`);
          }
          if (f.house !== undefined && actualHouse !== undefined && f.house !== actualHouse) {
            const validH = truth.validPlanetHouses.get(pLower);
            if (!validH?.has(f.house)) {
              errors.push(`Structured tuple error: D1 ${pLower} is in H${actualHouse}, not H${f.house}.`);
            }
          }
        } else if (options.engineSession && (VARGA_TYPES as readonly string[]).includes(vt)) {
          const vc = options.engineSession.getVargaChart(vt);
          const pos = vc.placements.find((pl) => pl.planet === pLower);
          if (pos) {
            if (sLower && pos.sign.toLowerCase() !== sLower) {
              errors.push(`Structured tuple error: ${vt} ${pLower} is in ${pos.sign}, not ${sLower}.`);
            }
            if (f.house !== undefined && pos.house !== f.house) {
              errors.push(`Structured tuple error: ${vt} ${pLower} is in H${pos.house}, not H${f.house}.`);
            }
          }
        }
      }
    }
  }

  const textToValidate = `${narrativeText} ${answer.because.map((b) => b.claim).join(' ')}`;

  // 5a. "<Planet> [is] [placed|sits|positioned|transiting] in <Sign>" (perspective-scoped D1 vs D9/Transit)
  const planetInSignRe =
    /\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\s+(?:is\s+)?(?:sits\s+|placed\s+|positioned\s+|located\s+|transiting\s+)?in\s+(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/gi;
  for (const m of textToValidate.matchAll(planetInSignRe)) {
    const idx = m.index ?? 0;
    if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
    const p = m[1]!.toLowerCase() as PlanetId;
    const s = m[2]!.toLowerCase();
    const isNonD1 = hasNonD1PerspectiveQualifier(textToValidate, idx, m[0].length);
    if (!isNonD1 && truth.d1StrictPlanetSigns.has(p)) {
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
    /\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\s+(?:is\s+)?(?:sits\s+|placed\s+|positioned\s+|located\s+|occupies\s+)?(?:in\s+)?(?:the\s+|your\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+house\b/gi;
  for (const m of textToValidate.matchAll(planetInHouseRe)) {
    const idx = m.index ?? 0;
    if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
    const p = m[1]!.toLowerCase() as PlanetId;
    const h = Number(m[2]);
    if (h < 1 || h > 12) continue;
    const isNonD1 = hasNonD1PerspectiveQualifier(textToValidate, idx, m[0].length);
    if (!isNonD1 && truth.d1StrictPlanetHouses.has(p)) {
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
    const allowed = truth.validHouseLords.get(h);
    if (allowed && allowed.size > 0 && !allowed.has(p)) {
      errors.push(
        `Relational lordship error: "${h}th lord ${p}" is wrong for this Lagna (actual lord: [${Array.from(allowed).join(', ')}]).`,
      );
    }
  }

  // 5d. Active Vimshottari Mahadasha Checker (unqualified present-tense Mahadasha assertions)
  const mahaFact = ws.getFact('dasha.current.maha');
  if (mahaFact?.value) {
    const actualMd = String(mahaFact.value).toLowerCase();
    const activeMdRe =
      /\b(?:currently\s+in|current\s+mahadasha\s+is|active\s+mahadasha\s+is)\s+(?:the\s+)?(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)(?:\s+(?:mahadasha|dasha))?\b/gi;
    for (const m of textToValidate.matchAll(activeMdRe)) {
      const idx = m.index ?? 0;
      if (isNegatedContext(textToValidate, idx, m[0].length)) continue;
      const around = textToValidate.slice(Math.max(0, idx - 40), Math.min(textToValidate.length, idx + m[0].length + 40));
      if (/\b(yogini|chara|narayana|ashtottari|kalachakra|shoola|sudarshana|previous|upcoming|next|antardasha)\b/i.test(around)) {
        continue;
      }
      const claimedMd = m[1]!.toLowerCase();
      if (claimedMd !== actualMd) {
        errors.push(
          `Active Mahadasha error: claimed current Mahadasha is "${claimedMd}", whereas chart's active Vimshottari Mahadasha is "${actualMd}".`,
        );
      }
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
  const roleProfiles = getFunctionalRolesForLagna(truth.lagnaIndex);
  const yogakaraka = roleProfiles.find((r) => r.role === 'yogakaraka')?.planet ?? null;
  const functionalMalefics = roleProfiles.filter((r) => r.role === 'functional_malefic').map((r) => r.planet);
  const marakas = roleProfiles.filter((r) => r.isMaraka).map((r) => r.planet);

  // 6a. Yogakaraka accuracy check
  if (yogakaraka) {
    const ykMaleficRe = new RegExp(`\\b${yogakaraka}\\b[^.]{0,36}\\bfunctional\\s+malefic\\b`, 'i');
    if (ykMaleficRe.test(answer.answer)) {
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
    if (!forbiddenGemPlanets.has(g.planet)) continue;
    for (const m of answer.answer.matchAll(g.re)) {
      const idx = m.index ?? 0;
      const windowAround = answer.answer.slice(Math.max(0, idx - 60), Math.min(answer.answer.length, idx + m[0].length + 60));
      if (GEM_RECOMMEND_RE.test(windowAround) && !isNegatedContext(answer.answer, idx, m[0].length)) {
        errors.push(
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
  if (answer.verdict?.confidence === 'High' && options.convergenceReports?.some((r) => r.confidenceGrade === 'Conditional')) {
    errors.push(
      'Confidence calibration error: verdict.confidence cannot be "High" when deterministic Convergence Matrix is Conditional.',
    );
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

  // 1. Prune invalid evidenceIds and drop completely ungrounded claims if >=1 valid claim remains
  const keptBecause: ComposedAnswer['because'] = [];
  for (const b of repaired.because) {
    const validIds = b.evidenceIds.filter((eid) => {
      if (observed.ids.has(eid)) return true;
      if (ws?.getFact?.(eid)) return true;
      if (ws?.db?.prepare('SELECT id FROM finding WHERE id = ? OR rule_id = ?').get(eid, eid)) return true;
      if (ws?.db?.prepare('SELECT id FROM period WHERE id = ?').get(eid)) return true;
      return false;
    });
    if (validIds.length !== b.evidenceIds.length) {
      changed = true;
    }
    if (validIds.length > 0) {
      keptBecause.push({ ...b, evidenceIds: validIds });
    }
  }
  if (keptBecause.length > 0 && keptBecause.length !== repaired.because.length) {
    repaired.because = keptBecause;
    changed = true;
  } else if (keptBecause.length > 0) {
    repaired.because = keptBecause;
  }

  // 2. Snap timing dates to scannedWindows or drop non-existent timing windows
  let timingChanged = false;
  const keptTiming: ComposedAnswer['timing'] = [];
  for (const tw of repaired.timing) {
    const match = scannedWindows.find((w) => w.id === tw.windowId);
    if (!match) {
      timingChanged = true;
      changed = true;
      continue;
    }
    const mStart = match.startUtc.slice(0, 10);
    const mEnd = match.endUtc.slice(0, 10);
    if (tw.startUtc.slice(0, 10) !== mStart || tw.endUtc.slice(0, 10) !== mEnd) {
      timingChanged = true;
      changed = true;
      keptTiming.push({ ...tw, startUtc: mStart, endUtc: mEnd });
    } else {
      keptTiming.push(tw);
    }
  }
  if (timingChanged) {
    repaired.timing = keptTiming;
  }

  // 3. Clamp verdict.confidence to match deterministic ConvergenceReport ceiling
  if (repaired.verdict && options.convergenceReports && options.convergenceReports.length > 0) {
    const hasCond = options.convergenceReports.some((r) => r.confidenceGrade === 'Conditional');
    const hasMod = options.convergenceReports.some((r) => r.confidenceGrade === 'Moderate');
    if (hasCond && repaired.verdict.confidence !== 'Conditional') {
      repaired.verdict.confidence = 'Conditional';
      changed = true;
    } else if (hasMod && repaired.verdict.confidence === 'High') {
      repaired.verdict.confidence = 'Moderate';
      changed = true;
    }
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
      `Birth time is marked ${timeCert}; cusp-sensitive divisional houses depend on exact birth time.`,
    );
  }
  if (appendedDisclosures.length > 0) {
    const addition = appendedDisclosures.join(' ');
    repaired.uncertainty = repaired.uncertainty ? `${repaired.uncertainty} ${addition}` : addition;
    changed = true;
  }

  return { repaired, changed };
}
