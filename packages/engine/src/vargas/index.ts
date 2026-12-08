import { norm360, signOf } from '../angles.js';
import type { GrahaName } from '../natal/types.js';

export const VARGA_TYPES = [
  'D1',
  'D2',
  'D3',
  'D4',
  'D5',
  'D6',
  'D7',
  'D8',
  'D9',
  'D10',
  'D11',
  'D12',
  'D16',
  'D20',
  'D24',
  'D27',
  'D30',
  'D40',
  'D45',
  'D60',
] as const;

export type VargaType = (typeof VARGA_TYPES)[number];

export const VARGA_LABELS: Record<VargaType, string> = {
  D1: 'D1 Rashi (Birth Horoscope)',
  D2: 'D2 Hora (Wealth & Prosperity)',
  D3: 'D3 Drekkana (Siblings & Energy)',
  D4: 'D4 Chaturthamsha (Luck & Fixed Assets)',
  D5: 'D5 Panchamsha (Fame, Power & Followers)',
  D6: 'D6 Shashthamsha (Health, Debts & Litigation)',
  D7: 'D7 Saptamamsha (Children & Progeny)',
  D8: 'D8 Ashtamsha (Sudden Troubles & Longevity)',
  D9: 'D9 Navamsha (Dharma, Spouse & Destiny)',
  D10: 'D10 Dashamamsha (Profession & Status)',
  D11: 'D11 Rudramsha (Destruction, Sudden Gains & Victory)',
  D12: 'D12 Dwadashamamsha (Parents & Lineage)',
  D16: 'D16 Shodashamsha (Vehicles & Pleasures)',
  D20: 'D20 Vimshamsha (Spiritual Pursuits)',
  D24: 'D24 Chaturvimshamsha (Learning & Knowledge)',
  D27: 'D27 Saptavimshamsha (Strengths & Weaknesses)',
  D30: 'D30 Trimshamsha (Misfortune & Evils)',
  D40: 'D40 Khavedamsha (Auspicious / Inauspicious Effects)',
  D45: 'D45 Akshavedamsha (General Well-Being & Character)',
  D60: 'D60 Shashtiamsha (Past Karma & Fine Destiny)',
};

export interface VargaPlacement {
  varga: VargaType;
  graha: GrahaName | 'lagna';
  sign: string;
  signIndex: number; // 0 = aries, 1 = taurus, ...
  houseFromLagna: number; // 1-12
}

/**
 * Calculates Divisional Chart (Varga) sign placement according to classical Parashara rules.
 * @param lon Sidereal longitude in decimal degrees [0, 360)
 * @param varga The divisional chart type
 */
export const calculateVargaSign = (lon: number, varga: VargaType): number => {
  const normLon = norm360(lon);
  const signIndex = Math.floor(normLon / 30); // 0..11
  const degInSign = normLon - signIndex * 30; // 0..30
  const isOddSign = signIndex % 2 === 0; // Aries = 0 (odd in astrology, 1st sign)
  const modality = signIndex % 3; // 0 = Movable, 1 = Fixed, 2 = Dual
  const triplicity = signIndex % 4; // 0 = Fire, 1 = Earth, 2 = Air, 3 = Water

  switch (varga) {
    case 'D1': // Rashi
      return signIndex;

    case 'D2': {
      // Hora (2 parts of 15° each)
      // Odd signs: 1st half Sun (Leo = 4), 2nd half Moon (Cancer = 3)
      // Even signs: 1st half Moon (Cancer = 3), 2nd half Sun (Leo = 4)
      const part = Math.floor(degInSign / 15);
      if (isOddSign) {
        return part === 0 ? 4 : 3;
      } else {
        return part === 0 ? 3 : 4;
      }
    }

    case 'D3': {
      // Drekkana (3 parts of 10° each)
      // 1st part: same sign (1st), 2nd: 5th from it (+4), 3rd: 9th from it (+8)
      const part = Math.min(2, Math.floor(degInSign / 10));
      const offset = part === 0 ? 0 : part === 1 ? 4 : 8;
      return (signIndex + offset) % 12;
    }

    case 'D4': {
      // Chaturthamsha (4 parts of 7°30' each)
      // 1st: same, 2nd: 4th (+3), 3rd: 7th (+6), 4th: 10th (+9)
      const part = Math.min(3, Math.floor(degInSign / 7.5));
      return (signIndex + part * 3) % 12;
    }

    case 'D5': {
      // Panchamsha (5 parts of 6° each — Fame, Authority, Followers)
      // Odd signs: Ar(0), Aq(10), Sg(8), Ge(2), Li(6)
      // Even signs: Ta(1), Vi(5), Pi(11), Cp(9), Sc(7)
      const part = Math.min(4, Math.floor(degInSign / 6));
      const oddSeq = [0, 10, 8, 2, 6];
      const evenSeq = [1, 5, 11, 9, 7];
      return isOddSign ? oddSeq[part]! : evenSeq[part]!;
    }

    case 'D6': {
      // Shashthamsha (6 parts of 5° each — Health, Debts, Litigation)
      // Odd signs: start from Aries (0); Even signs: start from Libra (6)
      const part = Math.min(5, Math.floor(degInSign / 5));
      const startSign = isOddSign ? 0 : 6;
      return (startSign + part) % 12;
    }

    case 'D7': {
      // Saptamsha (7 parts of 4°17'08.57" each = 30/7)
      // Odd signs: start from same sign
      // Even signs: start from 7th sign (+6)
      const part = Math.min(6, Math.floor(degInSign / (30 / 7)));
      const startSign = isOddSign ? signIndex : (signIndex + 6) % 12;
      return (startSign + part) % 12;
    }

    case 'D8': {
      // Ashtamsha (8 parts of 3°45' = 3.75° each — Sudden Troubles & Longevity)
      // Movable: start from Aries (0); Fixed: start from Sagittarius (8); Dual: start from Leo (4)
      const part = Math.min(7, Math.floor(degInSign / 3.75));
      const startSign = modality === 0 ? 0 : modality === 1 ? 8 : 4;
      return (startSign + part) % 12;
    }

    case 'D9': {
      // Navamsha (9 parts of 3°20' each)
      // Movable signs: start from same sign (0)
      // Fixed signs: start from 9th sign (+8)
      // Dual signs: start from 5th sign (+4)
      const part = Math.min(8, Math.floor(degInSign / (30 / 9)));
      let startOffset = 0;
      if (modality === 0) startOffset = 0;
      else if (modality === 1) startOffset = 8;
      else startOffset = 4;

      return (signIndex + startOffset + part) % 12;
    }

    case 'D10': {
      // Dashamsha (10 parts of 3° each)
      // Odd signs: start from same sign
      // Even signs: start from 9th sign (+8)
      const part = Math.min(9, Math.floor(degInSign / 3));
      const startSign = isOddSign ? signIndex : (signIndex + 8) % 12;
      return (startSign + part) % 12;
    }

    case 'D11': {
      // Rudramsha (11 parts of 2°43'38.18" = 30/11° each — Destruction, Sudden Gains, Victory)
      // Anti-zodiacal start from Aries: Ar->Ar(0), Ta->Pi(11), Ge->Aq(10), ..., Sc->Vi(5)
      const part = Math.min(10, Math.floor(degInSign / (30 / 11)));
      const startSign = (12 - signIndex) % 12;
      return (startSign + part) % 12;
    }

    case 'D12': {
      // Dwadashamsha (12 parts of 2°30' each = 2.5°)
      // Starts from same sign and counts sequentially
      const part = Math.min(11, Math.floor(degInSign / 2.5));
      return (signIndex + part) % 12;
    }

    case 'D16': {
      // Shodashamsha (16 parts of 1°52'30" = 1.875°)
      // Movable: start from Aries (0)
      // Fixed: start from Leo (4)
      // Dual: start from Sagittarius (8)
      const part = Math.min(15, Math.floor(degInSign / 1.875));
      const startSign = modality === 0 ? 0 : modality === 1 ? 4 : 8;
      return (startSign + part) % 12;
    }

    case 'D20': {
      // Vimshamsha (20 parts of 1°30' = 1.5°)
      // Movable: start from Aries (0)
      // Fixed: start from Sagittarius (8)
      // Dual: start from Leo (4)
      const part = Math.min(19, Math.floor(degInSign / 1.5));
      const startSign = modality === 0 ? 0 : modality === 1 ? 8 : 4;
      return (startSign + part) % 12;
    }

    case 'D24': {
      // Chaturvimshamsha (24 parts of 1°15' = 1.25°)
      // Odd signs: start from Leo (4)
      // Even signs: start from Cancer (3)
      const part = Math.min(23, Math.floor(degInSign / 1.25));
      const startSign = isOddSign ? 4 : 3;
      return (startSign + part) % 12;
    }

    case 'D27': {
      // Saptavimshamsha / Bhamsa (27 parts of 1°06'40" = 30/27)
      // Fire: start from Aries (0)
      // Earth: start from Cancer (3)
      // Air: start from Libra (6)
      // Water: start from Capricorn (9)
      const part = Math.min(26, Math.floor(degInSign / (30 / 27)));
      const startSign = triplicity === 0 ? 0 : triplicity === 1 ? 3 : triplicity === 2 ? 6 : 9;
      return (startSign + part) % 12;
    }

    case 'D30': {
      // Trimshamsha (5 unequal parts)
      // Odd signs:
      //   0°-5°: Mars (Aries=0)
      //   5°-10°: Saturn (Aquarius=10)
      //   10°-18°: Jupiter (Sagittarius=8)
      //   18°-25°: Mercury (Gemini=2)
      //   25°-30°: Venus (Libra=6)
      // Even signs:
      //   0°-5°: Venus (Taurus=1)
      //   5°-12°: Mercury (Virgo=5)
      //   12°-20°: Jupiter (Pisces=11)
      //   20°-25°: Saturn (Capricorn=9)
      //   25°-30°: Mars (Scorpio=7)
      if (isOddSign) {
        if (degInSign < 5) return 0;
        if (degInSign < 10) return 10;
        if (degInSign < 18) return 8;
        if (degInSign < 25) return 2;
        return 6;
      } else {
        if (degInSign < 5) return 1;
        if (degInSign < 12) return 5;
        if (degInSign < 20) return 11;
        if (degInSign < 25) return 9;
        return 7;
      }
    }

    case 'D40': {
      // Khavedamsha (40 parts of 45' = 0.75°)
      // Odd signs: start from Aries (0)
      // Even signs: start from Libra (6)
      const part = Math.min(39, Math.floor(degInSign / 0.75));
      const startSign = isOddSign ? 0 : 6;
      return (startSign + part) % 12;
    }

    case 'D45': {
      // Akshavedamsha (45 parts of 40' = 30/45 = 2/3°)
      // Movable: start from Aries (0)
      // Fixed: start from Leo (4)
      // Dual: start from Sagittarius (8)
      const part = Math.min(44, Math.floor(degInSign / (30 / 45)));
      const startSign = modality === 0 ? 0 : modality === 1 ? 4 : 8;
      return (startSign + part) % 12;
    }

    case 'D60': {
      // Shashtiamsha (60 parts of 30' = 0.5°)
      // BPHS Ch. 6, Verses 33-34: count from the planet's own natal sign
      const part = Math.min(59, Math.floor(degInSign / 0.5));
      return (signIndex + part) % 12;
    }

    default:
      return signIndex;
  }
};

export interface ShashtiamshaDeity {
  index: number; // 1..60
  name: string;
  nature: 'benefic' | 'malefic';
}

/**
 * 60 Shashtiamsha Deities (BPHS Ch. 6, Verses 35-41).
 * For odd signs, index runs 1..60; for even signs, index reverses 60..1.
 */
export const SHASHTIAMSHA_DEITIES: readonly ShashtiamshaDeity[] = [
  { index: 1, name: 'Ghora', nature: 'malefic' },
  { index: 2, name: 'Rakshasa', nature: 'malefic' },
  { index: 3, name: 'Deva', nature: 'benefic' },
  { index: 4, name: 'Kubera', nature: 'benefic' },
  { index: 5, name: 'Yaksha', nature: 'benefic' },
  { index: 6, name: 'Kinnara', nature: 'benefic' },
  { index: 7, name: 'Bhrashta', nature: 'malefic' },
  { index: 8, name: 'Kulaghna', nature: 'malefic' },
  { index: 9, name: 'Garala', nature: 'malefic' },
  { index: 10, name: 'Vahni', nature: 'malefic' },
  { index: 11, name: 'Maya', nature: 'malefic' },
  { index: 12, name: 'Purishaka', nature: 'malefic' },
  { index: 13, name: 'Apampati', nature: 'benefic' },
  { index: 14, name: 'Marutwan', nature: 'benefic' },
  { index: 15, name: 'Kaala', nature: 'malefic' },
  { index: 16, name: 'Sarpa', nature: 'malefic' },
  { index: 17, name: 'Amrita', nature: 'benefic' },
  { index: 18, name: 'Indu', nature: 'benefic' },
  { index: 19, name: 'Mridu', nature: 'benefic' },
  { index: 20, name: 'Komala', nature: 'benefic' },
  { index: 21, name: 'Heramba', nature: 'benefic' },
  { index: 22, name: 'Brahma', nature: 'benefic' },
  { index: 23, name: 'Vishnu', nature: 'benefic' },
  { index: 24, name: 'Maheshwara', nature: 'benefic' },
  { index: 25, name: 'Deva', nature: 'benefic' },
  { index: 26, name: 'Ardra', nature: 'benefic' },
  { index: 27, name: 'Kalinasha', nature: 'malefic' },
  { index: 28, name: 'Kshiteesha', nature: 'benefic' },
  { index: 29, name: 'Kamalakara', nature: 'benefic' },
  { index: 30, name: 'Gulika', nature: 'malefic' },
  { index: 31, name: 'Mrityu', nature: 'malefic' },
  { index: 32, name: 'Kaala (II)', nature: 'malefic' },
  { index: 33, name: 'Davagni', nature: 'malefic' },
  { index: 34, name: 'Ghora (II)', nature: 'malefic' },
  { index: 35, name: 'Yama', nature: 'malefic' },
  { index: 36, name: 'Kantaka', nature: 'malefic' },
  { index: 37, name: 'Suddha', nature: 'benefic' },
  { index: 38, name: 'Amrita (II)', nature: 'benefic' },
  { index: 39, name: 'Poornachandra', nature: 'benefic' },
  { index: 40, name: 'Vishadagdha', nature: 'malefic' },
  { index: 41, name: 'Kulanasha', nature: 'malefic' },
  { index: 42, name: 'Vamshakshaya', nature: 'malefic' },
  { index: 43, name: 'Utpata', nature: 'malefic' },
  { index: 44, name: 'Kaala (III)', nature: 'malefic' },
  { index: 45, name: 'Saumya', nature: 'benefic' },
  { index: 46, name: 'Komala (II)', nature: 'benefic' },
  { index: 47, name: 'Sheetala', nature: 'benefic' },
  { index: 48, name: 'Karaladamshtra', nature: 'malefic' },
  { index: 49, name: 'Chandramukhi', nature: 'benefic' },
  { index: 50, name: 'Praveena', nature: 'benefic' },
  { index: 51, name: 'Kalapavaka', nature: 'malefic' },
  { index: 52, name: 'Dandayudha', nature: 'malefic' },
  { index: 53, name: 'Nirmala', nature: 'benefic' },
  { index: 54, name: 'Saumya (II)', nature: 'benefic' },
  { index: 55, name: 'Kroora', nature: 'malefic' },
  { index: 56, name: 'Atisheetala', nature: 'benefic' },
  { index: 57, name: 'Amrita (III)', nature: 'benefic' },
  { index: 58, name: 'Payodhi', nature: 'benefic' },
  { index: 59, name: 'Bhramana', nature: 'malefic' },
  { index: 60, name: 'Indurekha', nature: 'benefic' },
];

export const getShashtiamshaDeity = (lon: number): ShashtiamshaDeity => {
  const normLon = norm360(lon);
  const signIndex = Math.floor(normLon / 30);
  const degInSign = normLon - signIndex * 30;
  const part = Math.min(59, Math.floor(degInSign / 0.5));
  const isOddSign = signIndex % 2 === 0;
  const idx = isOddSign ? part : 59 - part;
  return SHASHTIAMSHA_DEITIES[idx]!;
};

export * from './amsabala.js';

