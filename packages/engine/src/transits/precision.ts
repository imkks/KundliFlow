import { norm360, angleDiff, signOf, SIGNS } from '../angles.js';
import type { EphemerisProvider } from '../ephemeris/types.js';
import { houseFromSign } from '../natal/positions.js';
import type { NatalChart, VedicGraha } from '../natal/types.js';
import { computeBhriguBindu } from '../natal/bnn.js';

export interface PrecisionIngressEvent {
  type: 'ingress';
  planet: 'jupiter' | 'saturn' | 'rahu' | 'ketu';
  dateIso: string;
  utcIso: string;
  jdUt: number;
  fromSign: string;
  toSign: string;
  toSignIndex: number;
  retrogradeIngress: boolean;
  moonHouseAtIngress: number; // House of Transit Moon from Natal Moon -> Murthi basis
}

export interface PrecisionStationEvent {
  type: 'station_rx' | 'station_direct';
  planet: 'jupiter' | 'saturn';
  dateIso: string;
  utcIso: string;
  jdUt: number;
  sign: string;
  degInSign: number;
}

export interface PrecisionDegreeHitEvent {
  type: 'exact_hit';
  transitPlanet: 'jupiter' | 'saturn' | 'rahu' | 'ketu';
  targetPoint: string; // e.g. 'lagna', 'moon', 'sun', 'bhriguBindu', ...
  aspect: string; // 'conjunction_0' | 'opposition_180' | 'trine_120' | 'trine_240' | 'saturn_3rd_60' | 'saturn_10th_270' | 'mars_4th_90' ...
  exactDateIso: string;
  windowStartIso: string;
  windowEndIso: string;
  minOrbDeg: number;
  transitSign: string;
  houseFromLagna: number;
  houseFromMoon: number;
}

export interface PrecisionEclipseEvent {
  type: 'solar_eclipse' | 'lunar_eclipse';
  dateIso: string;
  utcIso: string;
  jdUt: number;
  lon: number;
  sign: string;
  degInSign: number;
  houseFromLagna: number;
  houseFromMoon: number;
  natalPointsWithinOrb: Array<{ point: string; orbDeg: number }>;
}

export interface PrecisionTransitReport {
  fromIso: string;
  toIso: string;
  ingresses: PrecisionIngressEvent[];
  stations: PrecisionStationEvent[];
  exactHits: PrecisionDegreeHitEvent[];
  eclipses: PrecisionEclipseEvent[];
}

export interface PrecisionTransitOptions {
  maxOrbDeg?: number;
  stepDays?: number;
  targetPoints?: Array<'lagna' | 'moon' | 'sun' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'bhriguBindu'>;
}

function isoToJd(iso: string): number {
  const ms = Date.parse(iso);
  return (Number.isFinite(ms) ? ms : Date.now()) / 86400000 + 2440587.5;
}

function jdToIso(jdUt: number): string {
  return new Date((jdUt - 2440587.5) * 86400000).toISOString();
}

function getSiderealBody(
  eph: EphemerisProvider,
  jdUt: number,
  planet: 'jupiter' | 'saturn' | 'rahu' | 'ketu' | 'sun' | 'moon',
  natal: NatalChart,
): { lon: number; signIndex: number; speed: number } {
  const ay = eph.ayanamsa(jdUt, natal.ayanamsa.id);
  if (planet === 'rahu' || planet === 'ketu') {
    const nodeState =
      natal.time && natal.grahas.rahu
        ? eph.meanNode(jdUt)
        : eph.meanNode(jdUt);
    const rahuLon = norm360(nodeState.lon - ay);
    const lon = planet === 'rahu' ? rahuLon : norm360(rahuLon + 180);
    return { lon, signIndex: Math.floor(lon / 30), speed: nodeState.speed };
  }
  const st = eph.bodies(jdUt, [planet])[planet];
  const lon = norm360(st.lon - ay);
  return { lon, signIndex: Math.floor(lon / 30), speed: st.speed };
}

function getAspectTargets(
  transitPlanet: 'jupiter' | 'saturn' | 'rahu' | 'ketu',
): Array<{ name: string; angle: number }> {
  const res = [
    { name: 'conjunction_0', angle: 0 },
    { name: 'opposition_180', angle: 180 },
  ];
  if (transitPlanet === 'jupiter' || transitPlanet === 'rahu' || transitPlanet === 'ketu') {
    res.push({ name: 'trine_120', angle: 120 }, { name: 'trine_240', angle: 240 });
  }
  if (transitPlanet === 'saturn') {
    res.push({ name: 'saturn_3rd_60', angle: 60 }, { name: 'saturn_10th_270', angle: 270 });
  }
  return res;
}

/**
 * Computes exact sign ingresses (with Moon house at ingress for Murthi Nirnaya),
 * planetary stations (Rx/D), exact degree hits (<= maxOrbDeg), and solar/lunar eclipses
 * activating natal points over [fromIso, toIso].
 */
export function computePrecisionTransitEvents(
  natal: NatalChart,
  eph: EphemerisProvider,
  fromIso: string,
  toIso: string,
  options?: PrecisionTransitOptions,
): PrecisionTransitReport {
  const startJd = isoToJd(fromIso);
  const endJd = Math.max(startJd + 1, isoToJd(toIso));
  const stepDays = Math.max(1, options?.stepDays ?? 4);
  const maxOrb = options?.maxOrbDeg ?? 2.5;

  const lagnaSignIndex = natal.lagna?.signIndex ?? 0;
  const natalMoonSignIndex = natal.grahas.moon.signIndex;

  // Build natal target longitudes
  const bb = computeBhriguBindu(natal);
  const targetPool: Record<string, number> = {
    moon: natal.grahas.moon.lon,
    sun: natal.grahas.sun.lon,
    mars: natal.grahas.mars.lon,
    mercury: natal.grahas.mercury.lon,
    jupiter: natal.grahas.jupiter.lon,
    venus: natal.grahas.venus.lon,
    saturn: natal.grahas.saturn.lon,
    bhriguBindu: bb.lon,
  };
  if (natal.lagna) targetPool.lagna = natal.lagna.lon;

  const chosenTargets = options?.targetPoints ?? [
    'lagna',
    'moon',
    'sun',
    'jupiter',
    'saturn',
    'venus',
    'bhriguBindu',
  ];

  const slowPlanets: Array<'jupiter' | 'saturn' | 'rahu' | 'ketu'> = [
    'jupiter',
    'saturn',
    'rahu',
    'ketu',
  ];

  const ingresses: PrecisionIngressEvent[] = [];
  const stations: PrecisionStationEvent[] = [];
  const exactHits: PrecisionDegreeHitEvent[] = [];

  for (const tp of slowPlanets) {
    const samples: Array<{ jd: number; lon: number; signIndex: number; speed: number }> = [];
    for (let jd = startJd; jd <= endJd; jd += stepDays) {
      const s = getSiderealBody(eph, jd, tp, natal);
      samples.push({ jd, ...s });
    }
    if (samples[samples.length - 1]!.jd < endJd) {
      const s = getSiderealBody(eph, endJd, tp, natal);
      samples.push({ jd: endJd, ...s });
    }

    const aspects = getAspectTargets(tp);

    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1]!;
      const curr = samples[i]!;

      // 1. Sign Ingress Detection + Bisection Refinement
      if (prev.signIndex !== curr.signIndex) {
        let lo = prev.jd;
        let hi = curr.jd;
        const loSign = prev.signIndex;
        for (let b = 0; b < 18; b++) {
          const mid = (lo + hi) / 2;
          const m = getSiderealBody(eph, mid, tp, natal);
          if (m.signIndex === loSign) lo = mid;
          else hi = mid;
        }
        const ingressJd = (lo + hi) / 2;
        const moonAtIngress = getSiderealBody(eph, ingressJd, 'moon', natal);
        const utcIso = jdToIso(ingressJd);
        const isRetro = (tp === 'rahu' || tp === 'ketu') ? false : prev.speed < 0 || curr.speed < 0;

        ingresses.push({
          type: 'ingress',
          planet: tp,
          dateIso: utcIso.slice(0, 10),
          utcIso,
          jdUt: Number(ingressJd.toFixed(4)),
          fromSign: SIGNS[prev.signIndex]!,
          toSign: SIGNS[curr.signIndex]!,
          toSignIndex: curr.signIndex,
          retrogradeIngress: isRetro,
          moonHouseAtIngress: houseFromSign(moonAtIngress.signIndex, natalMoonSignIndex),
        });
      }

      // 2. Stationary Rx / Direct Detection for Jupiter & Saturn
      if ((tp === 'jupiter' || tp === 'saturn') && prev.speed * curr.speed <= 0 && prev.speed !== curr.speed) {
        let lo = prev.jd;
        let hi = curr.jd;
        const loNeg = prev.speed < 0;
        for (let b = 0; b < 18; b++) {
          const mid = (lo + hi) / 2;
          const m = getSiderealBody(eph, mid, tp, natal);
          if ((m.speed < 0) === loNeg) lo = mid;
          else hi = mid;
        }
        const stJd = (lo + hi) / 2;
        const stState = getSiderealBody(eph, stJd, tp, natal);
        const sObj = signOf(stState.lon);
        const utcIso = jdToIso(stJd);
        stations.push({
          type: prev.speed >= 0 && curr.speed < 0 ? 'station_rx' : 'station_direct',
          planet: tp,
          dateIso: utcIso.slice(0, 10),
          utcIso,
          jdUt: Number(stJd.toFixed(4)),
          sign: sObj.sign,
          degInSign: Number(sObj.degInSign.toFixed(2)),
        });
      }
    }

    // 3. Exact Degree Hit Detection via signed aspect residual zero-crossings / minima
    for (const targetKey of chosenTargets) {
      const tLon = targetPool[targetKey];
      if (tLon === undefined) continue;

      for (const asp of aspects) {
        let inWindow = false;
        let winStart = samples[0]!.jd;
        let bestJd = samples[0]!.jd;
        let bestOrb = 999;

        const orbAt = (lon: number) => Math.abs(angleDiff(norm360(lon + asp.angle), tLon));

        for (let i = 0; i < samples.length; i++) {
          const s = samples[i]!;
          const orb = orbAt(s.lon);
          if (orb <= maxOrb) {
            if (!inWindow) {
              inWindow = true;
              winStart = s.jd;
              bestOrb = orb;
              bestJd = s.jd;
            } else if (orb < bestOrb) {
              bestOrb = orb;
              bestJd = s.jd;
            }
          } else if (inWindow) {
            // Refine minimum within [bestJd - stepDays, bestJd + stepDays] using ternary search
            let lo = Math.max(startJd, bestJd - stepDays);
            let hi = Math.min(endJd, bestJd + stepDays);
            for (let t = 0; t < 16; t++) {
              const m1 = lo + (hi - lo) / 3;
              const m2 = hi - (hi - lo) / 3;
              const o1 = orbAt(getSiderealBody(eph, m1, tp, natal).lon);
              const o2 = orbAt(getSiderealBody(eph, m2, tp, natal).lon);
              if (o1 < o2) hi = m2;
              else lo = m1;
            }
            const exactJd = (lo + hi) / 2;
            const exactState = getSiderealBody(eph, exactJd, tp, natal);
            const exactOrb = orbAt(exactState.lon);

            exactHits.push({
              type: 'exact_hit',
              transitPlanet: tp,
              targetPoint: targetKey,
              aspect: asp.name,
              exactDateIso: jdToIso(exactJd).slice(0, 10),
              windowStartIso: jdToIso(winStart).slice(0, 10),
              windowEndIso: jdToIso(s.jd).slice(0, 10),
              minOrbDeg: Number(exactOrb.toFixed(2)),
              transitSign: SIGNS[exactState.signIndex]!,
              houseFromLagna: houseFromSign(exactState.signIndex, lagnaSignIndex),
              houseFromMoon: houseFromSign(exactState.signIndex, natalMoonSignIndex),
            });
            inWindow = false;
            bestOrb = 999;
          }
        }

        if (inWindow) {
          const exactState = getSiderealBody(eph, bestJd, tp, natal);
          exactHits.push({
            type: 'exact_hit',
            transitPlanet: tp,
            targetPoint: targetKey,
            aspect: asp.name,
            exactDateIso: jdToIso(bestJd).slice(0, 10),
            windowStartIso: jdToIso(winStart).slice(0, 10),
            windowEndIso: jdToIso(endJd).slice(0, 10),
            minOrbDeg: Number(bestOrb.toFixed(2)),
            transitSign: SIGNS[exactState.signIndex]!,
            houseFromLagna: houseFromSign(exactState.signIndex, lagnaSignIndex),
            houseFromMoon: houseFromSign(exactState.signIndex, natalMoonSignIndex),
          });
        }
      }
    }
  }

  // 4. Solar & Lunar Eclipse Scan (2-day step on Moon - Sun syzygy near nodes)
  const eclipses: PrecisionEclipseEvent[] = [];
  const eclStep = 2;
  let prevDiff0 = norm360(
    getSiderealBody(eph, startJd, 'moon', natal).lon - getSiderealBody(eph, startJd, 'sun', natal).lon,
  );
  for (let jd = startJd + eclStep; jd <= endJd; jd += eclStep) {
    const currDiff = norm360(
      getSiderealBody(eph, jd, 'moon', natal).lon - getSiderealBody(eph, jd, 'sun', natal).lon,
    );
    // New Moon crossing (prevDiff > 300 && currDiff < 60)
    const isNewMoon = prevDiff0 > 290 && currDiff < 70;
    // Full Moon crossing (prevDiff < 180 && currDiff >= 180)
    const isFullMoon = prevDiff0 < 180 && currDiff >= 180;

    if (isNewMoon || isFullMoon) {
      let lo = jd - eclStep;
      let hi = jd;
      const target = isNewMoon ? 0 : 180;
      for (let b = 0; b < 16; b++) {
        const mid = (lo + hi) / 2;
        const m = getSiderealBody(eph, mid, 'moon', natal).lon;
        const s = getSiderealBody(eph, mid, 'sun', natal).lon;
        const err = norm360(m - s - target);
        if (err > 180) lo = mid;
        else hi = mid;
      }
      const eclJd = (lo + hi) / 2;
      const sunState = getSiderealBody(eph, eclJd, 'sun', natal);
      const moonState = getSiderealBody(eph, eclJd, 'moon', natal);
      const rahuState = getSiderealBody(eph, eclJd, 'rahu', natal);
      const ketuState = getSiderealBody(eph, eclJd, 'ketu', natal);

      const nodeOrb = Math.min(
        Math.abs(angleDiff(moonState.lon, rahuState.lon)),
        Math.abs(angleDiff(moonState.lon, ketuState.lon)),
      );
      if (nodeOrb <= (isNewMoon ? 17.5 : 11.5)) {
        const eclLon = isNewMoon ? sunState.lon : moonState.lon;
        const eclSign = signOf(eclLon);
        const natalPointsWithinOrb: Array<{ point: string; orbDeg: number }> = [];
        for (const [ptName, ptLon] of Object.entries(targetPool)) {
          const orb = Math.abs(angleDiff(eclLon, ptLon));
          if (orb <= 6.0) {
            natalPointsWithinOrb.push({ point: ptName, orbDeg: Number(orb.toFixed(2)) });
          }
        }
        const utcIso = jdToIso(eclJd);
        eclipses.push({
          type: isNewMoon ? 'solar_eclipse' : 'lunar_eclipse',
          dateIso: utcIso.slice(0, 10),
          utcIso,
          jdUt: Number(eclJd.toFixed(4)),
          lon: Number(eclLon.toFixed(2)),
          sign: eclSign.sign,
          degInSign: Number(eclSign.degInSign.toFixed(2)),
          houseFromLagna: houseFromSign(eclSign.signIndex, lagnaSignIndex),
          houseFromMoon: houseFromSign(eclSign.signIndex, natalMoonSignIndex),
          natalPointsWithinOrb,
        });
      }
    }
    prevDiff0 = currDiff;
  }

  ingresses.sort((a, b) => a.jdUt - b.jdUt);
  stations.sort((a, b) => a.jdUt - b.jdUt);
  exactHits.sort((a, b) => a.exactDateIso.localeCompare(b.exactDateIso));
  eclipses.sort((a, b) => a.jdUt - b.jdUt);

  return {
    fromIso,
    toIso,
    ingresses,
    stations,
    exactHits,
    eclipses,
  };
}
