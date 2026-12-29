import {
  buildDay,
  calculateKpPlacement,
  calculateVargaSign,
  computeAshtakoota,
  computeAshtakvarga,
  computeArudhaPadas,
  computeAvakahada,
  computeBhavaAnalysis,
  computeBnnAnalysis,
  computeCharaDashas,
  computeCharaKarakas,
  computeFavourableAndGhatak,
  computeKpChart,
  computeMicroConditions,
  computeMutualAspects,
  computePanchadhaFriendship,
  computePanchang,
  computePlanetaryAvasthas,
  computePrecisionTransitEvents,
  computeShadbala,
  computeSpecialLagnas,
  computeSripatiChalit,
  computeSudarshanaChakra,
  computeTransits,
  computeUpagrahas,
  computeVarshaphal,
  computeTajakaEntryChart,
  computeAnnualSahams,
  computeVimshottariDashas,
  computeYoginiDashas,
  createNatalDigest,
  detectYogasAndDoshas,
  houseFromSign,
  julianDayUt,
  KARAKA_NAMES,
  loadEphemeris,
  type ArudhaPadaItem,
  type AshtakootaResult,
  type AshtakvargaResult,
  type AvakahadaDetails,
  type BnnAnalysisResult,
  type ChalitChart,
  type CharaDashaTree,
  type CharaKaraka,
  type DayView,
  type DetectedAspect,
  type EphemerisProvider,
  type FavourableAndGhatakResult,
  type GrahaAvasthas,
  type HouseDossier,
  type KpChartResult,
  type MicroConditionsResult,
  type NatalChart,
  type PanchangResult,
  type PrecisionTransitReport,
  type ShadbalaResult,
  type SpecialLagnaPosition,
  type SudarshanaChakraResult,
  type TransitOverview,
  type UpagrahaPosition,
  type VargaType,
  type VarshaphalResult,
  type TajakaEntryChartResult,
  type VimshottariDashaTree,
  type YogaDetection,
  type YoginiDashaTree,
} from '@astro/engine';
import { PLANET_IDS, SIGN_IDS, type PlanetId } from '@astro/facts';

export interface CharaKarakaEntry {
  karaka: CharaKaraka;
  role: string;
  graha: string;
  degInSign: number;
  sign: string;
}

export interface JournalContextEntry {
  id: string;
  entryDate: string;
  note: string;
  energy: number;
  focus: number;
  mood: number;
  skySnapshot?: {
    horaRuler?: string;
    moonSign?: string;
    moonNakshatra?: string;
    band?: string;
    score?: number;
  };
}

export interface LifeEventContextEntry {
  id: string;
  title: string;
  eventDate: string;
  category: string;
}

export interface SlowTransitPlanetState {
  signIndex: number;
  sign: string;
  degInSign: number;
  houseFromLagna: number;
  houseFromMoon: number;
  retrograde: boolean;
  sav: number;
  bav: number;
}

export interface SlowTransitSnapshot {
  dateIso: string;
  jupiter: SlowTransitPlanetState;
  saturn: SlowTransitPlanetState;
}

export interface SlowTransitIngress {
  planet: 'jupiter' | 'saturn';
  dateIso: string;
  fromSign: string;
  toSign: string;
  toHouseFromLagna: number;
  toSav: number;
  retrograde: boolean;
}

export interface EngineSessionInput {
  natal: NatalChart;
  dailyLocation?: { tzId: string; lat: number; lon: number };
  shadbala?: ShadbalaResult | null;
  ashtakvarga?: AshtakvargaResult | null;
  dashas?: VimshottariDashaTree | null;
  transits?: TransitOverview | null;
  avasthas?: Record<string, GrahaAvasthas> | null;
  ephemeris?: EphemerisProvider | null;
  journalEntries?: JournalContextEntry[];
  lifeEvents?: LifeEventContextEntry[];
}

/**
 * Lazy, memoized engine wrapper over a NatalChart.
 * Computes any Level 1 engine module on demand in < 2 ms without bloating initial payloads.
 */
export class EngineSession {
  readonly natal: NatalChart;
  readonly dailyLocation: EngineSessionInput['dailyLocation'];
  private _shadbala: ShadbalaResult | null;
  private _ashtakvarga: AshtakvargaResult | null;
  private _vimshottari: VimshottariDashaTree | null;
  private _yogini: YoginiDashaTree | null = null;
  private _chara: CharaDashaTree | null = null;
  private _transits: TransitOverview | null;
  private _avasthas: Record<string, GrahaAvasthas> | null;
  private _chalit: ChalitChart | null = null;
  private _yogas: YogaDetection[] | null = null;
  private _karakas: CharaKarakaEntry[] | null = null;
  private _avakahada: AvakahadaDetails | null = null;
  private _ghatak: FavourableAndGhatakResult | null = null;
  private _aspects: DetectedAspect[] | null = null;
  private _panchang: PanchangResult | null = null;
  private _bhavas: HouseDossier[] | null = null;
  private _upagrahas: UpagrahaPosition[] | null = null;
  private _arudhas: ArudhaPadaItem[] | null = null;
  private _specialLagnas: SpecialLagnaPosition[] | null = null;
  private _kpChart: KpChartResult | null = null;
  private _bnn: BnnAnalysisResult | null = null;
  private _microConditions: MicroConditionsResult | null = null;
  private _varshaphalCache = new Map<number, VarshaphalResult>();
  private _precisionTransitCache = new Map<string, PrecisionTransitReport>();
  private _ingressMurthiCache: Partial<Record<PlanetId, { houseFromNatalMoon: number; dateIso?: string }>> | null = null;
  private _muhurtaCache = new Map<string, DayView>();
  private _eph: EphemerisProvider | null = null;
  private _journalEntries: JournalContextEntry[];
  readonly lifeEvents: LifeEventContextEntry[];

  constructor(input: EngineSessionInput) {
    this.natal = input.natal;
    this.dailyLocation = input.dailyLocation;
    this._shadbala = input.shadbala ?? null;
    this._ashtakvarga = input.ashtakvarga ?? null;
    this._vimshottari = input.dashas ?? null;
    this._transits = input.transits ?? null;
    this._avasthas = input.avasthas ?? null;
    this._eph = input.ephemeris ?? null;
    this._journalEntries = input.journalEntries ?? [];
    this.lifeEvents = input.lifeEvents ?? [];
  }

  getJournalEntries(): JournalContextEntry[] {
    return this._journalEntries;
  }

  get isWaxingMoon(): boolean {
    const { moon, sun } = this.natal.grahas;
    return (moon.lon - sun.lon + 360) % 360 < 180;
  }

  getShadbala(): ShadbalaResult {
    if (!this._shadbala) this._shadbala = computeShadbala(this.natal);
    return this._shadbala;
  }

  getAshtakvarga(): AshtakvargaResult {
    if (!this._ashtakvarga) {
      this._ashtakvarga = computeAshtakvarga({
        sun: this.natal.grahas.sun.signIndex,
        moon: this.natal.grahas.moon.signIndex,
        mars: this.natal.grahas.mars.signIndex,
        mercury: this.natal.grahas.mercury.signIndex,
        jupiter: this.natal.grahas.jupiter.signIndex,
        venus: this.natal.grahas.venus.signIndex,
        saturn: this.natal.grahas.saturn.signIndex,
        lagna: this.natal.lagna?.signIndex ?? 0,
      });
    }
    return this._ashtakvarga;
  }

  getVimshottari(): VimshottariDashaTree {
    if (!this._vimshottari) {
      const m = this.natal.grahas.moon;
      this._vimshottari = computeVimshottariDashas(
        m.nakshatraIndex,
        m.elapsedInNakshatra,
        this.natal.time.birthLocal,
        3,
      );
    }
    return this._vimshottari;
  }

  getYogini(): YoginiDashaTree {
    if (!this._yogini) {
      const m = this.natal.grahas.moon;
      this._yogini = computeYoginiDashas(
        m.nakshatraIndex,
        m.elapsedInNakshatra,
        this.natal.time.birthLocal,
      );
    }
    return this._yogini;
  }

  getChara(): CharaDashaTree {
    if (!this._chara) {
      this._chara = computeCharaDashas(
        this.natal.lagna?.signIndex ?? 0,
        this.natal.time.birthLocal,
        this.natal.grahas,
        2,
      );
    }
    return this._chara;
  }

  getTransits(): TransitOverview | null {
    return this._transits;
  }

  getAvasthas(): Record<string, GrahaAvasthas> {
    if (!this._avasthas) {
      this._avasthas = computePlanetaryAvasthas(this.natal.grahas);
    }
    return this._avasthas;
  }

  getChalit(): ChalitChart | null {
    if (!this._chalit && this.natal.lagna) {
      const lagnaLon = this.natal.lagna.lon;
      const mcLon = this.natal.mc?.lon ?? (lagnaLon + 270) % 360;
      this._chalit = computeSripatiChalit(lagnaLon, mcLon);
    }
    return this._chalit;
  }

  getKpPlacements() {
    const out: Record<string, ReturnType<typeof calculateKpPlacement>> = {};
    if (this.natal.lagna) {
      out.lagna = calculateKpPlacement(this.natal.lagna.lon);
    }
    for (const p of PLANET_IDS) {
      const g = this.natal.grahas[p];
      if (g) out[p] = calculateKpPlacement(g.lon);
    }
    return out;
  }

  getFriendships() {
    return computePanchadhaFriendship({
      sun: this.natal.grahas.sun.signIndex,
      moon: this.natal.grahas.moon.signIndex,
      mars: this.natal.grahas.mars.signIndex,
      mercury: this.natal.grahas.mercury.signIndex,
      jupiter: this.natal.grahas.jupiter.signIndex,
      venus: this.natal.grahas.venus.signIndex,
      saturn: this.natal.grahas.saturn.signIndex,
    });
  }

  getYogas(): YogaDetection[] {
    if (!this._yogas) this._yogas = detectYogasAndDoshas(this.natal);
    return this._yogas;
  }

  getKarakas(): CharaKarakaEntry[] {
    if (!this._karakas) {
      const map = computeCharaKarakas(this.natal.grahas);
      const order: CharaKaraka[] = ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'];
      const entries: CharaKarakaEntry[] = [];
      for (const [graha, karaka] of Object.entries(map)) {
        const g = this.natal.grahas[graha as PlanetId];
        entries.push({
          karaka,
          role: KARAKA_NAMES[karaka],
          graha,
          degInSign: g?.degInSign ?? 0,
          sign: g ? SIGN_IDS[g.signIndex]! : 'aries',
        });
      }
      entries.sort((a, b) => order.indexOf(a.karaka) - order.indexOf(b.karaka));
      this._karakas = entries;
    }
    return this._karakas;
  }

  getAvakahada(): AvakahadaDetails {
    if (!this._avakahada) {
      const m = this.natal.grahas.moon;
      this._avakahada = computeAvakahada(m.nakshatraIndex, m.signIndex);
    }
    return this._avakahada;
  }

  getGhatak(): FavourableAndGhatakResult {
    if (!this._ghatak) {
      const m = this.natal.grahas.moon;
      const birthYear = Number(this.natal.time.birthLocal.slice(0, 4)) || undefined;
      this._ghatak = computeFavourableAndGhatak(m.signIndex, birthYear);
    }
    return this._ghatak;
  }

  getMutualAspects(): DetectedAspect[] {
    if (!this._aspects) this._aspects = computeMutualAspects(this.natal.grahas);
    return this._aspects;
  }

  getPanchang(): PanchangResult {
    if (!this._panchang) {
      const sunLon = this.natal.grahas.sun.lon;
      const moonLon = this.natal.grahas.moon.lon;
      const dow = new Date(this.natal.time.birthUtc).getUTCDay();
      this._panchang = computePanchang(sunLon, moonLon, dow);
    }
    return this._panchang;
  }

  getBhavaAnalysis(): HouseDossier[] {
    if (!this._bhavas) {
      const sav = this.getAshtakvarga().sarva;
      this._bhavas = computeBhavaAnalysis(this.natal, this._transits ?? undefined, sav);
    }
    return this._bhavas;
  }

  getUpagrahas(): UpagrahaPosition[] {
    if (!this._upagrahas) this._upagrahas = computeUpagrahas(this.natal, this._eph ?? undefined);
    return this._upagrahas;
  }

  getKpChart(): KpChartResult {
    if (!this._kpChart) {
      this._kpChart = computeKpChart(this.natal, this._eph ?? undefined);
    }
    return this._kpChart;
  }

  getBnnAnalysis(): BnnAnalysisResult {
    if (!this._bnn) {
      this._bnn = computeBnnAnalysis(this.natal, this._transits);
    }
    return this._bnn;
  }

  getMicroConditions(): MicroConditionsResult {
    if (!this._microConditions) {
      this._microConditions = computeMicroConditions(this.natal);
    }
    return this._microConditions;
  }

  async getPrecisionTransitEvents(fromIso: string, toIso: string): Promise<PrecisionTransitReport> {
    const key = `${fromIso.slice(0, 10)}..${toIso.slice(0, 10)}`;
    const cached = this._precisionTransitCache.get(key);
    if (cached) return cached;
    const eph = await this.ensureEphemeris();
    const res = computePrecisionTransitEvents(this.natal, eph, fromIso, toIso);
    this._precisionTransitCache.set(key, res);
    return res;
  }

  async getSlowPlanetIngressMurthis(): Promise<
    Partial<Record<PlanetId, { houseFromNatalMoon: number; dateIso?: string }>>
  > {
    if (this._ingressMurthiCache) return this._ingressMurthiCache;
    const now = new Date();
    const past = new Date(now.getTime() - 900 * 86400 * 1000); // ~2.5 years lookback captures last Saturn/Jupiter/Rahu/Ketu ingress
    const rep = await this.getPrecisionTransitEvents(past.toISOString(), now.toISOString());
    const map: Partial<Record<PlanetId, { houseFromNatalMoon: number; dateIso?: string }>> = {};
    for (const ing of rep.ingresses) {
      // Sorted chronologically -> later entries overwrite earlier ones, yielding most recent ingress per planet
      map[ing.planet as PlanetId] = {
        houseFromNatalMoon: ing.moonHouseAtIngress,
        dateIso: ing.dateIso,
      };
    }
    this._ingressMurthiCache = map;
    return map;
  }

  getArudhaPadas(): ArudhaPadaItem[] {
    if (!this._arudhas) this._arudhas = computeArudhaPadas(this.natal);
    return this._arudhas;
  }

  getSpecialLagnas(): SpecialLagnaPosition[] {
    if (!this._specialLagnas) this._specialLagnas = computeSpecialLagnas(this.natal);
    return this._specialLagnas;
  }

  getSudarshana(referenceDateIso?: string): SudarshanaChakraResult {
    const birthMs = Date.parse(this.natal.time.birthUtc || this.natal.time.birthLocal);
    const refMs = referenceDateIso ? Date.parse(referenceDateIso) : Date.now();
    const ageYears = Number.isFinite(birthMs) && Number.isFinite(refMs)
      ? Math.max(0, (refMs - birthMs) / (365.2425 * 86400 * 1000))
      : 0;
    return computeSudarshanaChakra(this.natal, ageYears);
  }

  getAshtakoota(partnerMoonSignIndex: number, partnerMoonNakshatraIndex: number): AshtakootaResult {
    const m = this.natal.grahas.moon;
    return computeAshtakoota(
      { moonSignIndex: m.signIndex, moonNakshatraIndex: m.nakshatraIndex, pada: m.pada },
      { moonSignIndex: partnerMoonSignIndex, moonNakshatraIndex: partnerMoonNakshatraIndex },
    );
  }

  async getVarshaphal(targetYear: number): Promise<VarshaphalResult> {
    const cached = this._varshaphalCache.get(targetYear);
    if (cached) return cached;
    if (!this._eph) this._eph = await loadEphemeris('astronomy-engine');
    const res = computeVarshaphal(this._eph, this.natal, targetYear);
    this._varshaphalCache.set(targetYear, res);
    return res;
  }

  private _tajakaEntryCache = new Map<string, TajakaEntryChartResult>();
  private _slowTransitCache = new Map<string, SlowTransitSnapshot>();

  async ensureEphemeris(): Promise<EphemerisProvider> {
    if (!this._eph) this._eph = await loadEphemeris('astronomy-engine');
    return this._eph;
  }

  /**
   * Synchronously computes exact Lahiri sidereal Jupiter & Saturn transit state for any date
   * once the lightweight pure-JS ephemeris has been loaded via ensureEphemeris().
   */
  getSlowTransitAtDateSync(dateIso: string): SlowTransitSnapshot | null {
    const key = dateIso.slice(0, 10);
    const cached = this._slowTransitCache.get(key);
    if (cached) return cached;
    if (!this._eph) return null;

    const parts = key.split('-').map(Number);
    if (parts.length < 3 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1]) || !Number.isFinite(parts[2])) {
      return null;
    }
    const jdUt = julianDayUt(parts[0]!, parts[1]!, parts[2]!, 12, 0, 0);
    const ay = this._eph.ayanamsa(jdUt, this.natal.ayanamsa.id);
    const bodies = this._eph.bodies(jdUt, ['jupiter', 'saturn']);
    const lagnaIdx = this.natal.lagna?.signIndex ?? 0;
    const moonIdx = this.natal.grahas.moon.signIndex;
    const av = this.getAshtakvarga();

    const buildState = (planet: 'jupiter' | 'saturn'): SlowTransitPlanetState => {
      const b = bodies[planet];
      const sidLon = (((b.lon - ay) % 360) + 360) % 360;
      const signIndex = Math.floor(sidLon / 30) % 12;
      const degInSign = Number((sidLon % 30).toFixed(2));
      return {
        signIndex,
        sign: SIGN_IDS[signIndex]!,
        degInSign,
        houseFromLagna: houseFromSign(signIndex, lagnaIdx),
        houseFromMoon: houseFromSign(signIndex, moonIdx),
        retrograde: b.speed < 0,
        sav: av.sarva[signIndex] ?? 28,
        bav: av.bhinna?.[planet]?.[signIndex] ?? 4,
      };
    };

    const snap: SlowTransitSnapshot = {
      dateIso: key,
      jupiter: buildState('jupiter'),
      saturn: buildState('saturn'),
    };
    this._slowTransitCache.set(key, snap);
    return snap;
  }

  async getSlowTransitAtDate(dateIso: string): Promise<SlowTransitSnapshot | null> {
    await this.ensureEphemeris();
    return this.getSlowTransitAtDateSync(dateIso);
  }

  /**
   * Pinpoints exact future Jupiter & Saturn sign ingress dates (to ~1-day precision)
   * across [fromIso, toIso] in < 2ms using 28-day stride + 5-step binary search.
   */
  async getSlowTransitIngresses(fromIso: string, toIso: string): Promise<SlowTransitIngress[]> {
    await this.ensureEphemeris();
    const startMs = Date.parse(`${fromIso.slice(0, 10)}T12:00:00Z`);
    const endMs = Date.parse(`${toIso.slice(0, 10)}T12:00:00Z`);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];

    const dayMs = 86400 * 1000;
    const strideMs = 28 * dayMs;
    const toDateStr = (ms: number) => new Date(ms).toISOString().slice(0, 10);

    const ingresses: SlowTransitIngress[] = [];
    let prevMs = startMs;
    let prevSnap = this.getSlowTransitAtDateSync(toDateStr(prevMs));
    if (!prevSnap) return [];

    for (let curMs = Math.min(endMs, startMs + strideMs); ; curMs = Math.min(endMs, curMs + strideMs)) {
      const curSnap = this.getSlowTransitAtDateSync(toDateStr(curMs));
      if (!curSnap) break;

      for (const planet of ['jupiter', 'saturn'] as const) {
        if (curSnap[planet].signIndex !== prevSnap[planet].signIndex) {
          // 5-step binary search pinpoints exact ingress day within 1 day
          let lo = prevMs;
          let hi = curMs;
          const fromSignIdx = prevSnap[planet].signIndex;
          for (let step = 0; step < 5; step++) {
            const mid = Math.floor((lo + hi) / 2);
            const midSnap = this.getSlowTransitAtDateSync(toDateStr(mid));
            if (midSnap && midSnap[planet].signIndex === fromSignIdx) {
              lo = mid;
            } else {
              hi = mid;
            }
          }
          const exactSnap = this.getSlowTransitAtDateSync(toDateStr(hi)) ?? curSnap;
          ingresses.push({
            planet,
            dateIso: toDateStr(hi),
            fromSign: prevSnap[planet].sign,
            toSign: exactSnap[planet].sign,
            toHouseFromLagna: exactSnap[planet].houseFromLagna,
            toSav: exactSnap[planet].sav,
            retrograde: exactSnap[planet].retrograde,
          });
        }
      }

      prevMs = curMs;
      prevSnap = curSnap;
      if (curMs >= endMs) break;
    }

    ingresses.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
    return ingresses;
  }

  async getTajakaEntryChart(
    mode: 'monthly' | '60hr',
    targetDateIso: string,
  ): Promise<TajakaEntryChartResult> {
    const dateKey = targetDateIso.slice(0, 10);
    const cacheKey = `${mode}:${dateKey}`;
    const cached = this._tajakaEntryCache.get(cacheKey);
    if (cached) return cached;
    if (!this._eph) this._eph = await loadEphemeris('astronomy-engine');
    const yearNum = Number(dateKey.slice(0, 4)) || new Date().getUTCFullYear();
    const annual = await this.getVarshaphal(yearNum);
    const res = computeTajakaEntryChart(this._eph, this.natal, mode, targetDateIso, annual.varsheshwara);
    this._tajakaEntryCache.set(cacheKey, res);
    return res;
  }

  getSahams() {
    const sunH = houseFromSign(this.natal.grahas.sun.signIndex, this.natal.lagna?.signIndex ?? 0);
    const isDay = sunH >= 7 && sunH <= 12;
    return computeAnnualSahams(this.natal, isDay);
  }

  async getMuhurta(dateStr: string): Promise<DayView> {
    const cached = this._muhurtaCache.get(dateStr);
    if (cached) return cached;
    if (!this._eph) this._eph = await loadEphemeris('astronomy-engine');
    const digest = { ...createNatalDigest(this.natal), ...this.dailyLocation };
    const dayView = buildDay(this._eph, digest, dateStr, this.dailyLocation?.tzId ?? this.natal.time.tzId, {
      dashas: this.getVimshottari(),
      natalSarvaAshtakvarga: this.getAshtakvarga().sarva,
    });
    this._muhurtaCache.set(dateStr, dayView);
    return dayView;
  }

  getVargaChart(varga: VargaType) {
    const lagnaSignIndex = this.natal.lagna
      ? calculateVargaSign(this.natal.lagna.lon, varga)
      : 0;
    const placements: Array<{
      planet: PlanetId;
      signIndex: number;
      sign: string;
      house: number;
      vargottama: boolean;
    }> = [];
    for (const p of PLANET_IDS) {
      const g = this.natal.grahas[p];
      if (!g) continue;
      const vSignIdx = calculateVargaSign(g.lon, varga);
      placements.push({
        planet: p,
        signIndex: vSignIdx,
        sign: SIGN_IDS[vSignIdx]!,
        house: houseFromSign(vSignIdx, lagnaSignIndex),
        vargottama: vSignIdx === g.signIndex,
      });
    }
    return {
      varga,
      lagnaSign: SIGN_IDS[lagnaSignIndex]!,
      lagnaSignIndex,
      placements,
    };
  }
}
