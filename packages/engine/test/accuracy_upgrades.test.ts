import { describe, it, expect, beforeAll } from 'vitest';
import {
  calculateVargaSign,
  checkTransitVedha,
  computeArudhaPadas,
  computeAshtakvarga,
  computeBhriguBindu,
  computeBnnAnalysis,
  computeCharaDashas,
  computeEkadhipatyaShodhana,
  computeKpChart,
  computeKpRulingPlanets,
  computeMicroConditions,
  computePlacidusCusps,
  computePositions,
  computePrecisionTransitEvents,
  computeShadbala,
  computeShodhitaPinda,
  computeShodhyaPinda,
  computeTransits,
  computeTrikonaShodhana,
  computeUpagrahas,
  computeVarshaphal,
  detectYogasAndDoshas,
  evaluateKpDomainPromise,
  getShashtiamshaDeity,
  julianDayUt,
  loadEphemeris,
  performEkadhipatyaShodhana,
  performTrikonaShodhana,
  RASHI_GUNAKARA,
  resolveBirthTime,
  SHASHTIAMSHA_DEITIES,
  type EphemerisProvider,
  type NatalChart,
} from '../src/index.js';

describe('Phase 1 P0 Fixes & Phase 2 Core Accuracy Engines', () => {
  let eph: EphemerisProvider;
  let natal: NatalChart;

  beforeAll(async () => {
    eph = await loadEphemeris('swisseph');
    const t = resolveBirthTime({
      date: '1998-09-07',
      time: '23:20:34',
      tzId: 'Asia/Kolkata',
      placeName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
    });
    if (!t.success) throw new Error('Time resolution failed');
    natal = computePositions(
      eph,
      t.resolved,
      { name: 'Jamshedpur', lat: 22.8, lon: 86.166667 },
      { ayanamsa: 'lahiri', nodeType: 'mean', includeOuterPlanets: true },
    );
  });

  describe('Phase 1 P0 Calculation Fixes', () => {
    it('uses BPHS D60 sign progression (signIndex + part) % 12 and maps 60 deities cleanly', () => {
      expect(SHASHTIAMSHA_DEITIES).toHaveLength(60);
      // Aries (sign 0) at 0.1° -> part 0 -> sign 0 (Aries), odd sign deity 1 = Ghora
      expect(calculateVargaSign(0.1, 'D60')).toBe(0);
      expect(getShashtiamshaDeity(0.1).name).toBe('Ghora');
      // Taurus (sign 1, even) at 30.1° -> part 0 -> reversed deity index 60 (Indurekha)
      expect(calculateVargaSign(30.1, 'D60')).toBe(1);
      expect(getShashtiamshaDeity(30.1).index).toBe(60);
    });

    it('outputs BPHS Shadbala subComponents and Ishta/Kashta Phala with Sun rank #1', () => {
      const sb = computeShadbala(natal);
      expect(sb.planets.sun!.rank).toBe(1);
      expect(sb.planets.sun!.ishtaPhala).toBeGreaterThan(0);
      expect(sb.planets.sun!.kashtaPhala).toBeGreaterThanOrEqual(0);
      expect(sb.planets.sun!.subComponents).toBeDefined();
      expect(sb.planets.sun!.subComponents!.kendradiBala).toBe(60);
      expect(sb.planets.sun!.subComponents!.abdaMasaVaraHoraBala).toBe(0);
      expect(sb.planets.jupiter!.subComponents!.abdaMasaVaraHoraBala).toBe(15);
      expect(sb.planets.mercury!.subComponents!.abdaMasaVaraHoraBala).toBe(30);
      expect(sb.planets.moon!.subComponents!.abdaMasaVaraHoraBala).toBe(45);
      expect(sb.planets.mars!.subComponents!.abdaMasaVaraHoraBala).toBe(60);
    });

    it('fixes Ashtakvarga Virgo Rashi Gunakara to 5 and unifies Shodhana with shodhana.ts', () => {
      expect(RASHI_GUNAKARA[5]).toBe(5);
      const signs: Record<string, number> = {
        sun: natal.grahas.sun.signIndex,
        moon: natal.grahas.moon.signIndex,
        mars: natal.grahas.mars.signIndex,
        mercury: natal.grahas.mercury.signIndex,
        jupiter: natal.grahas.jupiter.signIndex,
        venus: natal.grahas.venus.signIndex,
        saturn: natal.grahas.saturn.signIndex,
        lagna: natal.lagna!.signIndex,
      };
      const av = computeAshtakvarga(signs);
      const tri = computeTrikonaShodhana(av.bhinna);
      const eka = computeEkadhipatyaShodhana(tri, signs);
      const pinda = computeShodhitaPinda(eka, signs);

      const directTri = performTrikonaShodhana(av.bhinna.sun);
      const occupied = Object.entries(signs)
        .filter(([k]) => k !== 'lagna')
        .map(([, v]) => v);
      const directEka = performEkadhipatyaShodhana(directTri, occupied);
      const directPinda = computeShodhyaPinda(directEka, signs);

      expect(tri.sun).toEqual(directTri);
      expect(eka.sun).toEqual(directEka);
      expect(pinda.sun.shodhitaPinda).toBe(directPinda.shodhyaPinda);
    });

    it('computes true astronomical Gulika/Mandi longitudes when ephemeris is supplied to computeUpagrahas', () => {
      const upNoEph = computeUpagrahas(natal);
      const upWithEph = computeUpagrahas(natal, eph);
      const gulNo = upNoEph.find((u) => u.id === 'gulika')!;
      const gulYes = upWithEph.find((u) => u.id === 'gulika')!;
      const manYes = upWithEph.find((u) => u.id === 'mandi')!;
      expect(gulYes.lon).toBeGreaterThanOrEqual(0);
      expect(gulYes.lon).toBeLessThan(360);
      expect(manYes.lon).not.toBe(gulYes.lon);
      // Astronomical Ascendant solver differs cleanly from linear 0.25°/min fallback
      expect(Math.abs(gulYes.lon - gulNo.lon)).toBeLessThan(35);
    });

    it('fixes Vish Yoga Saturn aspect direction, Chandra Grahan closest node, and Neecha Bhanga Scorpio/D9', () => {
      // Synthetic Vish Yoga test: Saturn in Aries (0), Moon in Aquarius (10) -> Moon is 11th from Saturn -> NOT Saturn aspecting Moon
      const noAspectChart: NatalChart = {
        ...natal,
        lagna: { ...natal.lagna!, signIndex: 1, sign: 'taurus' },
        grahas: {
          ...natal.grahas,
          sun: { ...natal.grahas.sun, lon: 15, signIndex: 0, sign: 'aries' },
          moon: { ...natal.grahas.moon, lon: 315, signIndex: 10, sign: 'aquarius' },
          saturn: { ...natal.grahas.saturn, lon: 12, signIndex: 0, sign: 'aries' },
        },
      };
      const yogasNoVish = detectYogasAndDoshas(noAspectChart);
      expect(yogasNoVish.find((y) => y.id === 'vish_dosha')!.presence).toBe(false);

      // Saturn in Aries (0), Moon in Gemini (2) -> Moon is 3rd from Saturn -> Saturn 3rd aspect -> Vish Yoga true!
      const aspect3rdChart: NatalChart = {
        ...noAspectChart,
        grahas: {
          ...noAspectChart.grahas,
          moon: { ...natal.grahas.moon, lon: 75, signIndex: 2, sign: 'gemini' },
        },
      };
      const yogasVish = detectYogasAndDoshas(aspect3rdChart);
      expect(yogasVish.find((y) => y.id === 'vish_dosha')!.presence).toBe(true);

      // Cross-sign Chandra Grahan: Moon at 29° Aries (29°), Rahu at 2° Taurus (32°, 3° away), Ketu at 2° Scorpio (212°)
      const crossGrahan: NatalChart = {
        ...noAspectChart,
        grahas: {
          ...noAspectChart.grahas,
          moon: { ...natal.grahas.moon, lon: 29, signIndex: 0, sign: 'aries' },
          rahu: { ...natal.grahas.rahu, lon: 32, signIndex: 1, sign: 'taurus' },
          ketu: { ...natal.grahas.ketu, lon: 212, signIndex: 7, sign: 'scorpio' },
        },
      };
      const ygCross = detectYogasAndDoshas(crossGrahan).find((y) => y.id === 'grahan_dosha')!;
      expect(ygCross.presence).toBe(true);
      expect(ygCross.description).toContain('Moon + Rahu');

      // Neecha Bhanga: Moon debilitated in Scorpio (7), Mars in 3rd Gemini, BUT Venus (lord of Moon's exaltation Taurus) in Kendra H4 (Leo)
      const nbMoonChart: NatalChart = {
        ...natal,
        lagna: { ...natal.lagna!, signIndex: 1, sign: 'taurus' },
        grahas: {
          ...natal.grahas,
          moon: { ...natal.grahas.moon, lon: 220, signIndex: 7, sign: 'scorpio' },
          mars: { ...natal.grahas.mars, lon: 70, signIndex: 2, sign: 'gemini' },
          venus: { ...natal.grahas.venus, lon: 130, signIndex: 4, sign: 'leo' },
          sun: { ...natal.grahas.sun, lon: 160, signIndex: 5, sign: 'virgo' },
        },
      };
      const nbYoga = detectYogasAndDoshas(nbMoonChart).find((y) => y.id === 'neecha_bhanga')!;
      expect(nbYoga.presence).toBe(true);
      expect(nbYoga.description).toContain('Venus');
    });

    it('supports Chara Dasha AD 9th-sign direction and optional 2-cycle (24 periods)', () => {
      const c1 = computeCharaDashas(natal.lagna!.signIndex, natal.time.birthLocal, natal.grahas);
      const c2 = computeCharaDashas(natal.lagna!.signIndex, natal.time.birthLocal, natal.grahas, 2);
      expect(c1.periods).toHaveLength(12);
      expect(c2.periods).toHaveLength(24);
      // Aries MD (signIndex 0): (0 + 8) % 12 = 8 (Sagittarius, direct) -> subPeriods direct starting Taurus (1)
      const ariChart = computeCharaDashas(0, '1998-09-07T12:00:00', natal.grahas);
      const ariMd = ariChart.periods.find((p) => p.signIndex === 0)!;
      expect(ariMd.subPeriods[0]!.signIndex).toBe(1);
    });

    it('resolves Arudha dual-lord strength, Varshaphal sunrise Vara Pati, and Vipareeta Vedha', () => {
      // Scorpio dual-lord: place Ketu conjunct 2 planets outside Scorpio while Mars is alone in Gemini
      const dualChart: NatalChart = {
        ...natal,
        lagna: { ...natal.lagna!, signIndex: 0, sign: 'aries' },
        grahas: {
          ...natal.grahas,
          mars: { ...natal.grahas.mars, signIndex: 2, degInSign: 10 },
          ketu: { ...natal.grahas.ketu, signIndex: 4, degInSign: 12 },
          sun: { ...natal.grahas.sun, signIndex: 4, degInSign: 15 },
          mercury: { ...natal.grahas.mercury, signIndex: 4, degInSign: 18 },
        },
      };
      const arudhas = computeArudhaPadas(dualChart);
      const a8 = arudhas.find((a) => a.house === 8)!; // Scorpio is H8 for Aries
      expect(a8.lord).toBe('ketu');

      // Varshaphal 2026 runs cleanly and assigns valid sunrise-to-sunrise varaPati
      const vp = computeVarshaphal(eph, natal, 2026);
      expect(vp.varaPati).toBeTruthy();

      // Vipareeta Vedha: Jupiter transiting adverse H12 (paired with fav H2) with Venus in H2 -> mitigated!
      const vedha = checkTransitVedha('jupiter', 12, {
        sun: 1,
        moon: 1,
        mars: 1,
        mercury: 1,
        jupiter: 12,
        venus: 2,
        saturn: 1,
        rahu: 1,
        ketu: 1,
      });
      expect(vedha.isFavourableHouse).toBe(false);
      expect(vedha.vipareetaVedha?.isMitigated).toBe(true);
      expect(vedha.vipareetaVedha?.mitigatingHouse).toBe(2);
    });
  });

  describe('Phase 2 Core New Engines (KP, BNN, Precision Transits, Micro-Conditions)', () => {
    it('computes Placidus cusps, 4-level KP significators, node agency, domain promise, and Ruling Planets', () => {
      const { houseSystem, cusps } = computePlacidusCusps(
        natal.time.julianDayUt,
        natal.place.lat,
        natal.place.lon,
        natal.ayanamsa.value,
        eph,
      );
      expect(houseSystem).toBe('placidus');
      expect(cusps).toHaveLength(12);
      // Cusp 1 = Sidereal Lagna
      expect(Math.abs(cusps[0]!.lon - natal.lagna!.lon)).toBeLessThan(0.05);

      const kp = computeKpChart(natal, eph);
      expect(kp.cusps).toHaveLength(12);
      expect(kp.houses[10]!.allSignificators.length).toBeGreaterThanOrEqual(1);
      expect(kp.nodeAgency.rahu.effectiveAgents.length).toBeGreaterThanOrEqual(1);

      const careerPromise = evaluateKpDomainPromise(kp, 'career');
      expect(careerPromise.primaryCusp).toBe(10);
      expect(['strong', 'moderate', 'mixed', 'denied']).toContain(careerPromise.promiseLevel);

      const rp = computeKpRulingPlanets('2026-12-08T10:00:00Z', 22.8, 86.17, eph, 'kp_new');
      expect(rp.rankedRulingPlanets.length).toBeGreaterThanOrEqual(2);
      expect(rp.dayLord).toBeTruthy();
    });

    it('computes Bhrigu Bindu and BNN degree-ordered 1-5-9 karaka flows with transit hits', () => {
      const bb = computeBhriguBindu(natal);
      expect(bb.lon).toBeGreaterThanOrEqual(0);
      expect(bb.lon).toBeLessThan(360);
      expect(bb.houseFromLagna).toBeGreaterThanOrEqual(1);

      const tr = computeTransits(
        eph,
        julianDayUt(2026, 12, 8, 10, 0, 0),
        natal.lagna!.signIndex,
        natal.grahas.moon.signIndex,
        undefined,
        undefined,
        { ayanamsa: natal.ayanamsa.id, nodeType: 'mean' },
      );
      const bnn = computeBnnAnalysis(natal, tr);
      expect(bnn.elementalTrines).toHaveLength(4);
      expect(bnn.karakaChains.saturn).toBeDefined();
      expect(bnn.karakaChains.jupiter).toBeDefined();
      // Verify degree-ordered planets inside each element trine are sorted ascending
      for (const et of bnn.elementalTrines) {
        for (let i = 1; i < et.degreeOrderedPlanets.length; i++) {
          expect(et.degreeOrderedPlanets[i]!.degInSign).toBeGreaterThanOrEqual(
            et.degreeOrderedPlanets[i - 1]!.degInSign,
          );
        }
      }
    });

    it('computes precision transits: exact ingresses with Moon house, stations, <=2.5° hits, and eclipses', () => {
      const rep = computePrecisionTransitEvents(natal, eph, '2026-01-01', '2027-07-01');
      expect(rep.ingresses.length).toBeGreaterThanOrEqual(1);
      for (const ing of rep.ingresses) {
        expect(ing.moonHouseAtIngress).toBeGreaterThanOrEqual(1);
        expect(ing.moonHouseAtIngress).toBeLessThanOrEqual(12);
      }
      expect(rep.stations.length).toBeGreaterThanOrEqual(1);
      expect(rep.exactHits.length).toBeGreaterThanOrEqual(1);
      for (const hit of rep.exactHits) {
        expect(hit.minOrbDeg).toBeLessThanOrEqual(2.5);
      }
      expect(rep.eclipses.length).toBeGreaterThanOrEqual(1);
    });

    it('computes Graha Yuddha, Yogi/Avayogi/Dagdha Rashi, Mrityu Bhaga, and 64th Navamsha', () => {
      // Synthetic chart triggering Graha Yuddha (Venus + Mars within 0.4°) + Mrityu Bhaga
      const synthChart: NatalChart = {
        ...natal,
        grahas: {
          ...natal.grahas,
          venus: { ...natal.grahas.venus, lon: 140.2, tropicalLon: 164.0, lat: 1.5, degInSign: 20.2, signIndex: 4, sign: 'leo' },
          mars: { ...natal.grahas.mars, lon: 140.6, tropicalLon: 164.4, lat: -0.5, degInSign: 20.6, signIndex: 4, sign: 'leo' },
          saturn: { ...natal.grahas.saturn, lon: 10.0, degInSign: 10.0, signIndex: 0, sign: 'aries' }, // Aries 10° = Saturn exact Mrityu Bhaga!
        },
      };
      const mc = computeMicroConditions(synthChart);
      expect(mc.planetaryWars).toHaveLength(1);
      expect(mc.planetaryWars[0]!.winner).toBe('venus');
      expect(mc.planetaryWars[0]!.loser).toBe('mars');
      expect(mc.yogiAvayogi.yogiPlanet).toBeTruthy();
      expect(mc.yogiAvayogi.avayogiPlanet).toBeTruthy();
      expect(mc.mrityuBhagaHits.some((m) => m.body === 'saturn' && m.severity === 'exact')).toBe(true);
      expect(mc.navamsha64AndDrekkana22.fromLagna.khara64Lord).toBeTruthy();
      expect(mc.navamsha64AndDrekkana22.fromMoon.khara22Lord).toBeTruthy();
    });
  });
});
