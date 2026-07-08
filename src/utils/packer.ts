import { CargoItem, PlacedBox, UnplacedBox, PackingResult, UldType } from '../types';

/**
 * Checks if a box fits within the physical contour of the selected ULD at a given coordinate.
 */
export function isInsideContour(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
  uld: UldType
): boolean {
  const { baseWidth, baseLength, maxHeight, contour } = uld;

  // 1. Basic boundary limits
  if (x < 0 || y < 0 || z < 0) return false;
  if (x + w > baseWidth || y + h > maxHeight || z + l > baseLength) return false;

  // 2. Contour calculations
  if (!contour || contour.type === 'none') {
    return true; // Simple rectangular box ULD
  }

  // Check contour limits at bottom of box (y) and top of box (y + h)
  const heightsToCheck = [y, y + h];

  for (const height of heightsToCheck) {
    if (height <= contour.slopeStartHeight) {
      continue; // Below slope start height, standard rectangular base applies
    }

    const relativeHeightPct = (height - contour.slopeStartHeight) / (maxHeight - contour.slopeStartHeight);

    if (contour.type === 'double-slope') {
      // Symmetrical slope on the left and right sides (X-axis)
      // Width shrinks from baseWidth down to topWidth
      const allowableWidth = baseWidth - (baseWidth - contour.topWidth) * relativeHeightPct;
      const dx = (baseWidth - allowableWidth) / 2;

      // The box must lie entirely within [dx, baseWidth - dx] along X-axis
      if (x < dx || (x + w) > (baseWidth - dx)) {
        return false;
      }
    } else if (contour.type === 'slope-side') {
      // Single slope (container wing). Usually base is narrower, top is wider
      // Standard AKE has baseWidth (e.g., 156 cm) and expands to topWidth (e.g., 201 cm) with overhang wing
      // The slope overhang goes outwards, e.g. on the right (X-axis).
      const allowableWidth = baseWidth + (contour.topWidth - baseWidth) * relativeHeightPct;

      if (x + w > allowableWidth) {
        return false;
      }
    } else if (contour.type === 'curve-upper') {
      // Curved upper profile (usually limits width slightly on main deck PMC pallets)
      const allowableWidth = baseWidth - (baseWidth - contour.topWidth) * Math.pow(relativeHeightPct, 1.5);
      const dx = (baseWidth - allowableWidth) / 2;

      if (x < dx || (x + w) > (baseWidth - dx)) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Checks if a candidate box overlaps with any already placed boxes.
 */
export function hasOverlap(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
  placedBoxes: PlacedBox[]
): boolean {
  for (const box of placedBoxes) {
    // 3D Box Overlap Intersection Check
    if (
      x < box.x + box.w &&
      x + w > box.x &&
      y < box.y + box.h &&
      y + h > box.y &&
      z < box.z + box.l &&
      z + l > box.z
    ) {
      return true;
    }
  }
  return false;
}

/**
 * 3D Cargo Pack Optimization Algorithm
 * Uses a heuristic Pivot/Extreme-Points list sorting items by volume FFD.
 */
export function packCargo(
  uld: UldType,
  items: CargoItem[],
  unit: 'metric' | 'imperial'
): PackingResult {
  // Convert all item dimensions and weights to Metric (cm and kg) internally
  const processedItems: {
    originalItem: CargoItem;
    w: number; // width in cm
    h: number; // height in cm
    l: number; // length in cm
    weightKg: number;
  }[] = [];

  for (const item of items) {
    let w = item.width;
    let h = item.height;
    let l = item.length;
    let weightKg = item.weight;

    if (unit === 'imperial') {
      w = item.width * 2.54;
      h = item.height * 2.54;
      l = item.length * 2.54;
      weightKg = item.weight * 0.45359237;
    }

    processedItems.push({
      originalItem: item,
      w,
      h,
      l,
      weightKg,
    });
  }

  // Sort items: largest volume first
  processedItems.sort((a, b) => {
    const volA = a.w * a.h * a.l;
    const volB = b.w * b.h * b.l;
    return volB - volA; // descending
  });

  const placedBoxes: PlacedBox[] = [];
  const unplacedBoxesMap: Map<string, { desc: string; count: number; reasons: Set<string> }> = new Map();
  
  let totalPlacedWeightKg = 0;
  let totalPlacedVolumeCbm = 0;
  let sequenceCounter = 1;

  // Max weight capacity of the ULD (Gross limit minus Tare)
  const maxNetWeightKg = uld.maxWeightKg - uld.tareWeightKg;

  // Active pivots (3D placement coordinate options)
  const pivots: { x: number; y: number; z: number }[] = [{ x: 0, y: 0, z: 0 }];

  const addPivot = (x: number, y: number, z: number) => {
    // Avoid duplicates
    if (!pivots.some((p) => Math.abs(p.x - x) < 0.1 && Math.abs(p.y - y) < 0.1 && Math.abs(p.z - z) < 0.1)) {
      pivots.push({ x, y, z });
    }
  };

  // Iterate through all items by priority (FFD)
  for (const itemSpec of processedItems) {
    const original = itemSpec.originalItem;
    let quantityToPack = original.quantity;

    for (let q = 0; q < quantityToPack; q++) {
      let placed = false;

      // Sort pivots: prioritize bottom-first (Y), back-first (Z), left-first (X)
      pivots.sort((a, b) => {
        if (Math.abs(a.y - b.y) > 0.1) return a.y - b.y;
        if (Math.abs(a.z - b.z) > 0.1) return a.z - b.z;
        return a.x - b.x;
      });

      // Try weight constraints first
      if (totalPlacedWeightKg + itemSpec.weightKg > maxNetWeightKg) {
        const itemId = original.id;
        const current = unplacedBoxesMap.get(itemId) || { desc: original.description, count: 0, reasons: new Set() };
        current.count += (quantityToPack - q);
        current.reasons.add('ULD max weight limit reached');
        unplacedBoxesMap.set(itemId, current);
        break; // Stop packing any heavier items if total weight exceeded
      }

      // Try different orientations if tilting is allowed
      const orientations: { w: number; h: number; l: number }[] = [];
      orientations.push({ w: itemSpec.w, h: itemSpec.h, l: itemSpec.l }); // Standard

      if (original.canTilt) {
        orientations.push({ w: itemSpec.l, h: itemSpec.h, l: itemSpec.w }); // Rotate flat
        orientations.push({ w: itemSpec.w, h: itemSpec.l, l: itemSpec.h }); // On side
        orientations.push({ w: itemSpec.h, h: itemSpec.w, l: itemSpec.l }); // On end
      } else {
        // Can only rotate flat (around Y-axis) to keep top side up!
        orientations.push({ w: itemSpec.l, h: itemSpec.h, l: itemSpec.w });
      }

      let bestPivotIndex = -1;
      let bestDim = { w: 0, h: 0, l: 0 };

      // Evaluate pivots
      pivotLoop: for (let i = 0; i < pivots.length; i++) {
        const p = pivots[i];

        // Check if there is cargo directly supporting this spot if we are above ground (y > 0)
        if (p.y > 0) {
          // Simplification for stackability: Check if we are packing on top of another non-stackable item
          const overlappingSupport = placedBoxes.filter(
            (b) => p.x >= b.x && p.x < b.x + b.w && p.z >= b.z && p.z < b.z + b.l && Math.abs(b.y + b.h - p.y) < 1.0
          );
          if (overlappingSupport.length > 0 && overlappingSupport.some((b) => !original.isStackable)) {
            continue; // Cannot place on non-stackable supporting items
          }
        }

        for (const dim of orientations) {
          // Check contour envelope
          if (!isInsideContour(p.x, p.y, p.z, dim.w, dim.h, dim.l, uld)) {
            continue;
          }

          // Check overlap with existing placed items
          if (hasOverlap(p.x, p.y, p.z, dim.w, dim.h, dim.l, placedBoxes)) {
            continue;
          }

          // Valid spot!
          bestPivotIndex = i;
          bestDim = dim;
          break pivotLoop;
        }
      }

      if (bestPivotIndex !== -1) {
        const pivot = pivots[bestPivotIndex];
        
        // Remove this pivot
        pivots.splice(bestPivotIndex, 1);

        // Place box
        const placedBox: PlacedBox = {
          id: `${original.id}-p${sequenceCounter}`,
          cargoItemId: original.id,
          description: original.description,
          color: original.color,
          x: pivot.x,
          y: pivot.y,
          z: pivot.z,
          w: bestDim.w,
          h: bestDim.h,
          l: bestDim.l,
          weight: itemSpec.weightKg,
          sequence: sequenceCounter++,
          hazardClass: original.hazardClass !== 'none' ? original.hazardClass : undefined,
          reference: original.reference,
        };

        placedBoxes.push(placedBox);
        totalPlacedWeightKg += itemSpec.weightKg;
        totalPlacedVolumeCbm += (bestDim.w * bestDim.h * bestDim.l) / 1000000; // convert cm3 to m3

        // Generate new pivots from the newly placed box's faces
        addPivot(pivot.x + bestDim.w, pivot.y, pivot.z); // Right
        addPivot(pivot.x, pivot.y + bestDim.h, pivot.z); // Top
        addPivot(pivot.x, pivot.y, pivot.z + bestDim.l); // Front

        placed = true;
      }

      if (!placed) {
        // Log item as unplaced
        const itemId = original.id;
        const current = unplacedBoxesMap.get(itemId) || { desc: original.description, count: 0, reasons: new Set() };
        current.count += 1;
        
        // Diagnose fit reason
        if (itemSpec.w > uld.baseWidth || itemSpec.h > uld.maxHeight || itemSpec.l > uld.baseLength) {
          current.reasons.add('Item dimensions exceed ULD size limitations');
        } else {
          current.reasons.add('No remaining space or contour fit constraints');
        }
        
        unplacedBoxesMap.set(itemId, current);
      }
    }
  }

  // Calculate volume utilization
  const totalVolumeUsable = uld.maxVolumeCbm;
  const volumeUtilizationPercent = Math.min((totalPlacedVolumeCbm / totalVolumeUsable) * 100, 100);

  // Calculate weight utilization
  const weightUtilizationPercent = Math.min((totalPlacedWeightKg / maxNetWeightKg) * 100, 100);

  // Calculate Center of Gravity (CoG)
  let sumMassX = 0;
  let sumMassY = 0;
  let sumMassZ = 0;
  let totalMass = 0;

  for (const box of placedBoxes) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const cz = box.z + box.l / 2;

    sumMassX += box.weight * cx;
    sumMassY += box.weight * cy;
    sumMassZ += box.weight * cz;
    totalMass += box.weight;
  }

  let cog = { x: 0, y: 0, z: 0, stabilityScore: 'stable' as 'stable' | 'caution' | 'critical' };

  if (totalMass > 0) {
    const cgX = sumMassX / totalMass;
    const cgY = sumMassY / totalMass;
    const cgZ = sumMassZ / totalMass;

    // Offsets relative to geometric center of the ULD base
    const geomX = uld.baseWidth / 2;
    const geomZ = uld.baseLength / 2;

    const offsetX = cgX - geomX;
    const offsetZ = cgZ - geomZ;

    // Calculate stability based on the percentage deviation from the base dimensions
    const devX = Math.abs(offsetX) / uld.baseWidth;
    const devZ = Math.abs(offsetZ) / uld.baseLength;
    const maxDev = Math.max(devX, devZ);

    let stabilityScore: 'stable' | 'caution' | 'critical' = 'stable';
    if (maxDev > 0.18) {
      stabilityScore = 'critical';
    } else if (maxDev > 0.08) {
      stabilityScore = 'caution';
    }

    cog = {
      x: Math.round(offsetX * 10) / 10,
      y: Math.round(cgY * 10) / 10,
      z: Math.round(offsetZ * 10) / 10,
      stabilityScore,
    };
  }

  // Final unplaced list format
  const unplacedBoxes: UnplacedBox[] = Array.from(unplacedBoxesMap.entries()).map(([id, val]) => ({
    cargoItemId: id,
    description: val.desc,
    count: val.count,
    reason: Array.from(val.reasons).join(', '),
  }));

  return {
    placedBoxes,
    unplacedBoxes,
    volumeUtilizationPercent,
    weightUtilizationPercent,
    totalPlacedWeightKg,
    totalPlacedVolumeCbm,
    centerOfGravity: cog,
  };
}
