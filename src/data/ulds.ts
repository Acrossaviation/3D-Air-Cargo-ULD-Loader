import { UldType, AircraftType } from '../types';

// Standard conversion constants
export const LBS_TO_KG = 0.45359237;
export const KG_TO_LBS = 2.20462262;
export const INCH_TO_CM = 2.54;
export const CM_TO_INCH = 0.393700787;
export const CBM_TO_CFT = 35.3146667;
export const CFT_TO_CBM = 0.0283168466;

export const STANDARD_ULDS: UldType[] = [
  {
    id: 'uld-ake',
    iataCode: 'AKE',
    name: 'AKE Container (LD3)',
    category: 'container',
    baseWidth: 156,
    baseLength: 153,
    maxHeight: 162,
    maxWeightKg: 1588,
    tareWeightKg: 85,
    maxVolumeCbm: 4.3,
    contour: {
      type: 'slope-side',
      slopeStartHeight: 50,
      topWidth: 201, // Side overhang wing extension
      topLength: 153,
    },
    description: 'The most common standard container for lower deck passenger widebody holds (B747, B777, B787, A330, A350). Features a single side slope/contour.',
  },
  {
    id: 'uld-pmc',
    iataCode: 'PMC',
    name: 'PMC Pallet (LD7 Flat / Contour)',
    category: 'pallet',
    baseWidth: 244,
    baseLength: 318,
    maxHeight: 162, // Lower Deck standard height
    maxWeightKg: 5035,
    tareWeightKg: 120,
    maxVolumeCbm: 11.5,
    contour: {
      type: 'double-slope', // Side overhang contours
      slopeStartHeight: 120,
      topWidth: 160,
      topLength: 318,
    },
    description: 'Universal standard cargo pallet. Used extensively in both lower deck and main deck configurations. Max gross weight 5,035 kg.',
  },
  {
    id: 'uld-pmc-main',
    iataCode: 'PMC-M',
    name: 'PMC Main Deck Pallet (High Contour)',
    category: 'pallet',
    baseWidth: 244,
    baseLength: 318,
    maxHeight: 244, // Main Deck standard height
    maxWeightKg: 6800,
    tareWeightKg: 130,
    maxVolumeCbm: 18.5,
    contour: {
      type: 'curve-upper',
      slopeStartHeight: 180,
      topWidth: 200,
      topLength: 318,
    },
    description: 'Main deck cargo pallet used on freighters, allowing higher stacking up to 244 cm with standard upper contour curvature.',
  },
  {
    id: 'uld-pag',
    iataCode: 'PAG/PIP',
    name: 'PAG or PIP Pallet (88" x 125")',
    category: 'pallet',
    baseWidth: 224,
    baseLength: 318,
    maxHeight: 162,
    maxWeightKg: 4626,
    tareWeightKg: 110,
    maxVolumeCbm: 10.5,
    contour: {
      type: 'double-slope',
      slopeStartHeight: 120,
      topWidth: 150,
      topLength: 318,
    },
    description: 'Slightly narrower than PMC. Compatible with lower deck and main decks of passenger and freighter aircraft.',
  },
  {
    id: 'uld-alf',
    iataCode: 'ALF',
    name: 'ALF Container (LD6)',
    category: 'container',
    baseWidth: 318,
    baseLength: 153,
    maxHeight: 162,
    maxWeightKg: 3175,
    tareWeightKg: 185,
    maxVolumeCbm: 8.9,
    contour: {
      type: 'double-slope',
      slopeStartHeight: 50,
      topWidth: 407, // Wing overhang on both sides
      topLength: 153,
    },
    description: 'Double-width LD3 container with overhang wings on both sides. Ideal for high-density lower deck cargo.',
  },
  {
    id: 'uld-pga',
    iataCode: 'PGA',
    name: 'PGA Double Pallet (96" x 238.5" Main Deck)',
    category: 'pallet',
    baseWidth: 244,
    baseLength: 606,
    maxHeight: 244,
    maxWeightKg: 11340,
    tareWeightKg: 410,
    maxVolumeCbm: 33.2,
    contour: {
      type: 'none',
      slopeStartHeight: 244,
      topWidth: 244,
      topLength: 606,
    },
    description: 'Extra-long double pallet for oversized outsized cargo, heavy machinery, or vehicles. Main deck freighter use only (B747F, B777F).',
  },
  {
    id: 'uld-dpe',
    iataCode: 'DPE',
    name: 'DPE Container (LD2)',
    category: 'container',
    baseWidth: 119,
    baseLength: 153,
    maxHeight: 162,
    maxWeightKg: 1225,
    tareWeightKg: 92,
    maxVolumeCbm: 3.4,
    contour: {
      type: 'slope-side',
      slopeStartHeight: 50,
      topWidth: 156,
      topLength: 153,
    },
    description: 'Half-width contoured container specifically sized for Boeing 767 lower deck operations.',
  },
];

export const STANDARD_AIRCRAFT: AircraftType[] = [
  {
    id: 'ac-b777f',
    name: 'Boeing 777F (Freighter)',
    category: 'widebody-freighter',
    maxPayloadKg: 102018,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf', 'uld-pga'],
    description: 'High-capacity, long-range twin-engine freighter capable of carrying full 244cm tall main-deck pallets and lower deck containers.',
  },
  {
    id: 'ac-b747-8f',
    name: 'Boeing 747-8F (Nose & Side-Loader)',
    category: 'widebody-freighter',
    maxPayloadKg: 137700,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf', 'uld-pga', 'uld-dpe'],
    description: 'The ultimate commercial freighter with an opening nose door. Carries oversized PGA and PMC pallets of any contour.',
  },
  {
    id: 'ac-b747-400f',
    name: 'Boeing 747-400F (Freighter)',
    category: 'widebody-freighter',
    maxPayloadKg: 113000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf', 'uld-pga'],
    description: 'Classic heavy widebody freighter with high main-deck ceiling. Standard main deck PMC-M and PAG compatibility.',
  },
  {
    id: 'ac-a350f',
    name: 'Airbus A350F (Freighter)',
    category: 'widebody-freighter',
    maxPayloadKg: 109000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf'],
    description: 'Next-generation fuel-efficient heavy freighter. Full compatibility with standard PMC and PAG ULD arrangements.',
  },
  {
    id: 'ac-md11f',
    name: 'McDonnell Douglas MD-11F (Freighter)',
    category: 'widebody-freighter',
    maxPayloadKg: 91670,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf'],
    description: 'Three-engine heavy freighter with highly automated cargo loading system and exceptional high-volume capacity.',
  },
  {
    id: 'ac-a330-200f',
    name: 'Airbus A330-200F (Freighter)',
    category: 'widebody-freighter',
    maxPayloadKg: 70000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf'],
    description: 'Mid-sized widebody freighter optimized for express freight networks and high-density pallet routing.',
  },
  {
    id: 'ac-a330-300p2f',
    name: 'Airbus A330-300P2F (Freighter Conversion)',
    category: 'widebody-freighter',
    maxPayloadKg: 61000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-alf'],
    description: 'Passenger-to-freighter conversion widebody. Popular with regional express and postal cargo networks.',
  },
  {
    id: 'ac-b767-300f',
    name: 'Boeing 767-300F (Freighter)',
    category: 'widebody-freighter',
    maxPayloadKg: 52700,
    compatibleUldIds: ['uld-ake', 'uld-pag', 'uld-dpe'],
    description: 'The workhorse of regional and express cargo carriers. Highly compatible with DPE (LD2) containers and PAG pallets.',
  },
  {
    id: 'ac-b777-300er',
    name: 'Boeing 777-300ER (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 22000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-alf', 'uld-dpe'],
    description: 'Passenger widebody. Excellent lower cargo holds supporting standard PMC pallets and LD3/AKE containers.',
  },
  {
    id: 'ac-b777-200lr',
    name: 'Boeing 777-200LR (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 18000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-dpe'],
    description: 'Long-range passenger widebody with substantial belly cargo allotments for global freight lines.',
  },
  {
    id: 'ac-a350-900',
    name: 'Airbus A350-900 (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 18500,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-alf'],
    description: 'Modern long-range passenger jet. Standard lower deck configuration for PMC pallets and LD3 (AKE) containers.',
  },
  {
    id: 'ac-a350-1000',
    name: 'Airbus A350-1000 (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 21000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-alf'],
    description: 'Stretched A350 passenger variant with extended lower cargo bays and high volume hold capabilities.',
  },
  {
    id: 'ac-b787-8',
    name: 'Boeing 787-8 Dreamliner (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 16000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-dpe'],
    description: 'Belly-cargo layout supporting standard LD3 and PMC pallet arrangements.',
  },
  {
    id: 'ac-b787-9',
    name: 'Boeing 787-9 Dreamliner (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 19500,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-dpe'],
    description: 'Popular widebody passenger jet with mid-to-high capacity cargo holds for international operations.',
  },
  {
    id: 'ac-b787-10',
    name: 'Boeing 787-10 Dreamliner (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 22000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-dpe'],
    description: 'Stretched Dreamliner with largest hold capacity in the 787 line, carrying up to 40 LD3 positions.',
  },
  {
    id: 'ac-a330-900neo',
    name: 'Airbus A330-900neo (Passenger)',
    category: 'widebody-passenger',
    maxPayloadKg: 17000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-alf'],
    description: 'Re-engined widebody passenger aircraft with optimized belly containers and pallet systems.',
  },
  {
    id: 'ac-a380-800',
    name: 'Airbus A380-800 (Passenger Heavy)',
    category: 'widebody-passenger',
    maxPayloadKg: 28000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-alf'],
    description: 'Double-deck mega-jetliner. Offers extensive lower cargo deck positions for standard ULD assemblies.',
  },
  {
    id: 'ac-b757-200f',
    name: 'Boeing 757-200F (Narrowbody Freighter)',
    category: 'narrowbody-freighter',
    maxPayloadKg: 25000,
    compatibleUldIds: ['uld-pag', 'uld-ake'],
    description: 'Narrowbody freighter capable of carry main-deck pallet networks and lower-deck bulk cargo.',
  },
  {
    id: 'ac-a321p2f',
    name: 'Airbus A321P2F (Narrowbody Freighter)',
    category: 'narrowbody-freighter',
    maxPayloadKg: 27000,
    compatibleUldIds: ['uld-ake', 'uld-pag', 'uld-dpe'],
    description: 'Passenger-to-Freighter conversion jet. Perfect for regional overnight express freight with main deck pallet loads.',
  },
  {
    id: 'ac-b737-800bcf',
    name: 'Boeing 737-800BCF (Narrowbody)',
    category: 'narrowbody-freighter',
    maxPayloadKg: 23900,
    compatibleUldIds: ['uld-pag', 'uld-pmc'],
    description: 'Popular short-to-medium-range regional freighter. Accepts cargo primarily on standard PAG/PMC main deck profiles.',
  },
  {
    id: 'ac-a300-600f',
    name: 'Airbus A300-600F (Freighter Classic)',
    category: 'widebody-freighter',
    maxPayloadKg: 49000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pag', 'uld-alf'],
    description: 'Classic widebody freighter with standard main deck capacity and side cargo loading systems.',
  },
  {
    id: 'ac-an124',
    name: 'Antonov An-124 Ruslan (Heavy Cargo)',
    category: 'widebody-freighter',
    maxPayloadKg: 120000,
    compatibleUldIds: ['uld-ake', 'uld-pmc', 'uld-pmc-main', 'uld-pag', 'uld-pga'],
    description: 'Heavy tactical military/commercial transport with ramp cargo entry, carrying super-heavy PGA double pallets.',
  }
];

// Conversions
export function convertLength(val: number, from: 'metric' | 'imperial', to: 'metric' | 'imperial'): number {
  if (from === to) return val;
  return to === 'metric' ? val * INCH_TO_CM : val * CM_TO_INCH;
}

export function convertWeight(val: number, from: 'metric' | 'imperial', to: 'metric' | 'imperial'): number {
  if (from === to) return val;
  return to === 'metric' ? val * LBS_TO_KG : val * KG_TO_LBS;
}

export function convertVolume(val: number, from: 'metric' | 'imperial', to: 'metric' | 'imperial'): number {
  if (from === to) return val;
  return to === 'metric' ? val * CFT_TO_CBM : val * CBM_TO_CFT;
}

export function formatNumber(val: number, decimals: number = 2): string {
  return val.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
