export type CargoUnit = 'metric' | 'imperial';

export interface AircraftType {
  id: string;
  name: string;
  category: 'widebody-freighter' | 'widebody-passenger' | 'narrowbody-freighter' | 'narrowbody-passenger';
  maxPayloadKg: number;
  compatibleUldIds: string[];
  description: string;
}

export interface UldContour {
  type: 'none' | 'slope-side' | 'curve-upper' | 'double-slope';
  slopeStartHeight: number; // Height at which the contour starts curving or sloping (cm)
  topWidth: number;          // Usable width at the absolute top (cm)
  topLength: number;         // Usable length at the absolute top (cm)
}

export interface UldType {
  id: string;
  iataCode: string;
  name: string;
  category: 'pallet' | 'container';
  baseWidth: number;  // Width in cm (typically across the aircraft)
  baseLength: number; // Length in cm (typically along the aircraft)
  maxHeight: number;  // Height in cm
  maxWeightKg: number; // Permissible weight in kg
  tareWeightKg: number;
  maxVolumeCbm: number; // Volume in cubic meters
  contour: UldContour;
  description: string;
}

export interface CargoItem {
  id: string;
  description: string;
  quantity: number;
  length: number; // Input value (unit depends on CargoUnit)
  width: number;  // Input value
  height: number; // Input value
  weight: number; // Input value (unit depends on CargoUnit)
  color: string;
  isStackable: boolean;
  canTilt: boolean;
  hazardClass?: string;
  reference?: string;
}

export interface PlacedBox {
  id: string;
  cargoItemId: string;
  description: string;
  color: string;
  x: number; // position in cm (left-to-right)
  y: number; // position in cm (bottom-to-top)
  z: number; // position in cm (back-to-front)
  w: number; // placed dimension in cm along X (width)
  h: number; // placed dimension in cm along Y (height)
  l: number; // placed dimension in cm along Z (length)
  weight: number; // kg
  sequence: number; // Loading order
  hazardClass?: string;
  reference?: string;
}

export interface UnplacedBox {
  cargoItemId: string;
  description: string;
  count: number;
  reason: string;
}

export interface PackingResult {
  placedBoxes: PlacedBox[];
  unplacedBoxes: UnplacedBox[];
  volumeUtilizationPercent: number;
  weightUtilizationPercent: number;
  totalPlacedWeightKg: number;
  totalPlacedVolumeCbm: number;
  centerOfGravity: {
    x: number; // Shift in cm relative to geometric center of ULD base (X offset)
    y: number; // Shift in cm (Y height CoG)
    z: number; // Shift in cm relative to geometric center of ULD base (Z offset)
    stabilityScore: 'stable' | 'caution' | 'critical';
  };
}

export interface AIAnalysisReport {
  summary: string;
  safetyChecklist: string[];
  stabilityCheck: string;
  lashingAdvice: string;
  dgHandling: string;
  optimizationTips: string;
}
