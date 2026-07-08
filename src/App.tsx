import { useState, useMemo, useEffect, useRef } from 'react';
import { STANDARD_ULDS, STANDARD_AIRCRAFT, formatNumber } from './data/ulds';
import { WORLD_AIRLINES } from './data/airlines';
import { packCargo } from './utils/packer';
import { CargoItem, UldType, AircraftType, CargoUnit } from './types';
import UldSelector from './components/UldSelector';
import CargoForm from './components/CargoForm';
import CargoVisualizer from './components/CargoVisualizer';
import AIAdvisor from './components/AIAdvisor';
import {
  Plane,
  Inbox,
  Weight,
  Layers,
  Activity,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  SlidersHorizontal,
  Info,
  Printer,
  Edit3
} from 'lucide-react';

export default function App() {
  // Dispatch & Manifest states
  const [projectName, setProjectName] = useState<string>('Project Delta Cargo Plan');
  const [selectedAirline, setSelectedAirline] = useState<string>('Lufthansa');
  const [airlineCode, setAirlineCode] = useState<string>('LH');
  const [flightNumber, setFlightNumber] = useState<string>('741');
  const [preparedBy, setPreparedBy] = useState<string>('Leadmaster Smith');
  const [projectDate, setProjectDate] = useState<string>(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  // Global configuration states
  const [unit, setUnit] = useState<CargoUnit>('metric');
  const [selectedAircraft, setSelectedAircraft] = useState<AircraftType | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [loadmasterNotes, setLoadmasterNotes] = useState<string>('');
  
  // Base default to PMC Pallet
  const [selectedUld, setSelectedUld] = useState<UldType>(
    STANDARD_ULDS.find((u) => u.iataCode === 'PMC') || STANDARD_ULDS[0]
  );

  const [activePalletIndex, setActivePalletIndex] = useState<number>(0);

  // Searchable airline states
  const [airlineDropdownOpen, setAirlineDropdownOpen] = useState<boolean>(false);
  const [airlineSearchQuery, setAirlineSearchQuery] = useState<string>('');

  const filteredAirlines = useMemo(() => {
    const query = airlineSearchQuery.toLowerCase().trim();
    if (!query) return WORLD_AIRLINES.slice(0, 15);
    return WORLD_AIRLINES.filter(
      (a) =>
        a.name.toLowerCase().includes(query) ||
        a.iataCode.toLowerCase().includes(query) ||
        a.country.toLowerCase().includes(query)
    ).slice(0, 50);
  }, [airlineSearchQuery]);

  // Pallet Identifier ID Numbers (User customizable)
  const [palletLabels, setPalletLabels] = useState<Record<number, string>>({
    0: 'PLT-747-01',
    1: 'PLT-747-02',
    2: 'PLT-747-03',
    3: 'PLT-747-04',
    4: 'PLT-747-05',
    5: 'PLT-747-06',
    6: 'PLT-747-07',
    7: 'PLT-747-08',
  });

  const visualizerRef = useRef<any>(null);
  const [printImages, setPrintImages] = useState<{ iso: string; top: string; front: string; side: string } | null>(null);

  // Initialize with some default manifest cargo items for an engaging initial user experience!
  // All dimensions are stored consistently in Metric (cm / kg) internally.
  const [cargoItems, setCargoItems] = useState<CargoItem[]>([
    {
      id: 'item-1',
      description: 'Medical Vaccine Box Class-9',
      quantity: 8,
      length: 40,
      width: 40,
      height: 40,
      weight: 12,
      color: '#10B981', // emerald-500
      isStackable: true,
      canTilt: false,
      hazardClass: 'Perishable',
      reference: 'AWB-102-4982',
    },
    {
      id: 'item-2',
      description: 'Heavy Component Crates',
      quantity: 3,
      length: 80,
      width: 60,
      height: 50,
      weight: 45,
      color: '#F59E0B', // amber-500
      isStackable: true,
      canTilt: true,
      hazardClass: 'none',
      reference: 'AWB-501-8392',
    },
    {
      id: 'item-3',
      description: 'Delicate Telemetry Servers',
      quantity: 2,
      length: 100,
      width: 50,
      height: 40,
      weight: 25,
      color: '#8B5CF6', // violet-500
      isStackable: false,
      canTilt: false,
      hazardClass: 'Fragile',
      reference: 'AWB-882-0193',
    }
  ]);

  // Solve for dynamic sequence of ULDs/Pallets to carry over all remaining cargo items until loaded
  const packingResultsList = useMemo(() => {
    const results: { palletIndex: number; label: string; result: any }[] = [];
    let currentCargoItems = [...cargoItems];
    let loopCount = 0;
    const maxUlds = 8; // Prevent browser tab hang if there are massive quantities

    while (currentCargoItems.length > 0 && loopCount < maxUlds) {
      const result = packCargo(selectedUld, currentCargoItems, 'metric');
      const label = palletLabels[loopCount] || `PLT-747-${String(loopCount + 1).padStart(2, '0')}`;
      
      results.push({
        palletIndex: loopCount,
        label,
        result,
      });

      // Check if there are unplaced boxes to carry over
      if (result.unplacedBoxes.length > 0) {
        // Safe-check: If no boxes could be placed at all on this ULD, they can never fit (e.g., physically too large)
        // Break to avoid infinite looping of unplaceable items
        if (result.placedBoxes.length === 0) {
          break;
        }

        const nextCargoItems: CargoItem[] = result.unplacedBoxes.map((unplaced) => {
          const original = cargoItems.find((item) => item.id === unplaced.cargoItemId);
          if (!original) return null;
          return {
            ...original,
            quantity: unplaced.count,
          };
        }).filter((it): it is CargoItem => it !== null);

        currentCargoItems = nextCargoItems;
        loopCount++;
      } else {
        break; // All cargo items successfully allocated!
      }
    }

    // Default to at least one empty pallet result if there are no items
    if (results.length === 0) {
      results.push({
        palletIndex: 0,
        label: palletLabels[0] || 'PLT-747-01',
        result: packCargo(selectedUld, [], 'metric'),
      });
    }

    return results;
  }, [selectedUld, cargoItems, palletLabels]);

  // Keep activePalletIndex bounded within the computed packingResultsList size,
  // and automatically switch to the newly created pallet when a new one is added
  const prevLengthRef = useRef(packingResultsList.length);
  useEffect(() => {
    if (packingResultsList.length > prevLengthRef.current) {
      setActivePalletIndex(packingResultsList.length - 1);
    } else if (activePalletIndex >= packingResultsList.length) {
      setActivePalletIndex(Math.max(0, packingResultsList.length - 1));
    }
    prevLengthRef.current = packingResultsList.length;
  }, [packingResultsList.length, activePalletIndex]);

  // Capture high-res diagram sketches on beforeprint events automatically
  useEffect(() => {
    const handleBeforePrint = () => {
      if (visualizerRef.current?.getImages) {
        try {
          const imgs = visualizerRef.current.getImages();
          setPrintImages(imgs);
        } catch (err) {
          console.error('Error capturing print sketches during beforeprint:', err);
        }
      }
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
    };
  }, []);

  const packingResult = useMemo(() => {
    return packingResultsList[activePalletIndex]?.result || packingResultsList[0].result;
  }, [packingResultsList, activePalletIndex]);

  // Total items in manifest
  const totalManifestItemsCount = useMemo(() => {
    return cargoItems.reduce((acc, it) => acc + it.quantity, 0);
  }, [cargoItems]);

  // Quick reset function
  const resetManifest = () => {
    setCargoItems([]);
  };

  // Convert gross capacities for display
  const uldNetPayloadKg = selectedUld.maxWeightKg - selectedUld.tareWeightKg;
  const displayPayloadLimit = unit === 'metric' ? `${uldNetPayloadKg} kg` : `${Math.round(uldNetPayloadKg * 2.20462262)} lbs`;
  const displayTotalWeight = unit === 'metric' ? `${formatNumber(packingResult.totalPlacedWeightKg, 1)} kg` : `${formatNumber(packingResult.totalPlacedWeightKg * 2.20462262, 1)} lbs`;

  const displayVolumeLimit = unit === 'metric' ? `${selectedUld.maxVolumeCbm} m³` : `${formatNumber(selectedUld.maxVolumeCbm * 35.3146667, 1)} ft³`;
  const displayTotalVolume = unit === 'metric' ? `${formatNumber(packingResult.totalPlacedVolumeCbm, 2)} m³` : `${formatNumber(packingResult.totalPlacedVolumeCbm * 35.3146667, 1)} ft³`;

  const usedW = useMemo(() => packingResult.placedBoxes.reduce((max, box) => Math.max(max, box.x + box.w), 0), [packingResult]);
  const usedH = useMemo(() => packingResult.placedBoxes.reduce((max, box) => Math.max(max, box.y + box.h), 0), [packingResult]);
  const usedL = useMemo(() => packingResult.placedBoxes.reduce((max, box) => Math.max(max, box.z + box.l), 0), [packingResult]);

  const leftoverW = useMemo(() => Math.max(0, selectedUld.baseWidth - usedW), [selectedUld, usedW]);
  const leftoverH = useMemo(() => Math.max(0, selectedUld.maxHeight - usedH), [selectedUld, usedH]);
  const leftoverL = useMemo(() => Math.max(0, selectedUld.baseLength - usedL), [selectedUld, usedL]);

  const toUnitApp = (valCm: number) => {
    if (unit === 'metric') {
      return `${Math.round(valCm)} cm`;
    } else {
      return `${Math.round(valCm / 2.54)} in`;
    }
  };

  // Printing trigger
  const handlePrint = () => {
    if (visualizerRef.current?.getImages) {
      try {
        const imgs = visualizerRef.current.getImages();
        setPrintImages(imgs);
      } catch (err) {
        console.error('Error capturing loading plan diagrams for print:', err);
      }
    }
    // Show print document helper modal (safeguard for iframe sandbox printing blocks)
    setIsPrintModalOpen(true);
    
    // Check if running inside an iframe (such as AI Studio dev preview)
    const isIframe = window.self !== window.top;
    
    // Briefly delay print execution to let React flush the DOM layout with the newly captured base64 sketches,
    // but only trigger standard window.print if we are in a top-level window context
    if (!isIframe) {
      setTimeout(() => {
        try {
          window.print();
        } catch (e) {
          console.warn('Standard sandboxed browser blocked iframe print call:', e);
        }
      }, 180);
    }
  };

  const downloadHtmlManifest = () => {
    const dateStr = new Date().toLocaleDateString();
    const timeStr = new Date().toLocaleTimeString();
    
    // Generate distinct pages/sections for each pallet in the project
    const pagesHtml = packingResultsList.map((palletItem, index) => {
      const pResult = palletItem.result;
      const uldName = palletLabels[index] || `PLT-747-${String(index + 1).padStart(2, '0')}`;
      
      // Capture high-resolution multi-view loading plan diagrams for this specific pallet
      let images = { iso: '', top: '', front: '', side: '' };
      if (visualizerRef.current?.getImages) {
        images = visualizerRef.current.getImages(selectedUld, pResult.placedBoxes);
      }

      const pUsedW = pResult.placedBoxes.reduce((max, box) => Math.max(max, box.x + box.w), 0);
      const pUsedH = pResult.placedBoxes.reduce((max, box) => Math.max(max, box.y + box.h), 0);
      const pUsedL = pResult.placedBoxes.reduce((max, box) => Math.max(max, box.z + box.l), 0);

      const pLeftoverW = Math.max(0, selectedUld.baseWidth - pUsedW);
      const pLeftoverH = Math.max(0, selectedUld.maxHeight - pUsedH);
      const pLeftoverL = Math.max(0, selectedUld.baseLength - pUsedL);

      const notesContent = loadmasterNotes.trim()
        ? `<div style="font-size: 10px; color: #1e293b; white-space: pre-line; line-height: 1.4; font-weight: 500;">${loadmasterNotes.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`
        : `<ul>
            <li>Maintain dangerous goods visual isolation in compliance with IATA hazard class spacing tables.</li>
            <li>Inspect finished build-up to guarantee physical securement, lashings, and cargo net latching locks.</li>
          </ul>`;

      const tableRows = pResult.placedBoxes.map((box) => `
        <tr>
          <td style="text-align: center; font-family: monospace; font-weight: bold; color: #475569;">${box.sequence}</td>
          <td style="font-weight: 600; color: #0f172a;">${box.description}</td>
          <td style="font-family: monospace; text-transform: uppercase; color: #475569;">${box.reference || 'AWB-GEN-9912'}</td>
          <td style="font-family: monospace; text-align: center; color: #334155;">${box.l} × ${box.w} × ${box.h} cm</td>
          <td style="font-family: monospace; font-weight: bold; text-align: right; color: #0f172a;">${box.weight} kg</td>
          <td style="text-align: center;">
            <span style="font-family: monospace; font-weight: bold; font-size: 8px; background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.5px;">
              ${box.hazardClass && box.hazardClass !== 'none' ? box.hazardClass.replace('-', ' ') : 'GEN'}
            </span>
          </td>
        </tr>
      `).join('');

      const unplacedRows = pResult.unplacedBoxes.map((u) => `
        <tr style="background: #fef2f2; color: #991b1b;">
          <td style="font-weight: bold; padding: 8px 10px;">${u.description}</td>
          <td style="text-align: center; font-family: monospace; font-weight: bold; padding: 8px 10px;">${u.count} Pcs</td>
          <td style="text-align: center; font-family: monospace; text-transform: uppercase; font-weight: bold; padding: 8px 10px;">${u.reason}</td>
        </tr>
      `).join('') || `<tr><td colspan="3" style="padding: 12px; text-align: center; color: #64748b; font-style: italic;">No unplaced cargo overflow. Everything loaded successfully.</td></tr>`;

      return `
      <div class="container ${index > 0 ? 'page-break' : ''}">
        <div style="text-align: right; font-family: monospace; font-size: 9px; color: #475569; margin-bottom: 5px; font-weight: bold;">
          PALLET PROFILE ${index + 1} OF ${packingResultsList.length}
        </div>
        
        <table class="header-table">
          <tr>
            <td class="header-logo" style="width: 50px; text-align: center; vertical-align: middle; padding-right: 15px;">
              ${airlineCode ? `
                <img src="https://images.kiwi.com/airlines/64/${airlineCode}.png" 
                     onerror="this.style.display='none'; document.getElementById('alt-logo-${index}').style.display='block';"
                     style="width: 42px; height: 42px; object-fit: contain; background: white; border-radius: 6px; padding: 2px; border: 1px solid #cbd5e1;" 
                     alt="${selectedAirline}" />
                <div id="alt-logo-${index}" style="display: none; font-size: 24px; font-weight: 850; color: #0f172a; font-family: monospace;">A3</div>
              ` : `
                <div style="font-size: 24px; font-weight: 850; color: #0f172a; font-family: monospace;">A3</div>
              `}
            </td>
            <td class="header-title-section">
              <h1 class="main-title">Cargo Load Manifest</h1>
              <p class="sub-title">${projectName} · AeroLoad 3D</p>
            </td>
            <td class="header-meta">
              <table>
                <tr><td>Operator:</td><td class="val">${selectedAirline || '—'}</td></tr>
                <tr><td>Flight:</td><td class="val">${airlineCode}${flightNumber ? ' ' + flightNumber : '—'}</td></tr>
                <tr><td>Aircraft:</td><td class="val">${selectedAircraft ? selectedAircraft.name : 'Boeing 777F (Freighter)'}</td></tr>
                <tr><td>Prepared by:</td><td class="val">${preparedBy || '—'}</td></tr>
                <tr><td>Date:</td><td class="val">${projectDate} — generated ${dateStr} ${timeStr}</td></tr>
              </table>
            </td>
          </tr>
        </table>
        
        <div class="divider"></div>
        
        <div class="specs-grid">
          <div class="specs-col">
            <div class="specs-label">Pallet ID</div>
            <div class="specs-val" style="color: #0369a1;">${uldName}</div>
          </div>
          <div class="specs-col">
            <div class="specs-label">ULD Type</div>
            <div class="specs-val">${selectedUld.iataCode} — ${selectedUld.name}</div>
            <div class="specs-sub">${selectedUld.baseLength} × ${selectedUld.baseWidth} × ${selectedUld.maxHeight} cm</div>
          </div>
          <div class="specs-col">
            <div class="specs-label">Weight</div>
            <div class="specs-val">${formatNumber(pResult.totalPlacedWeightKg, 1)} / ${selectedUld.maxWeightKg} kg</div>
            <div class="specs-sub">(${formatNumber(pResult.weightUtilizationPercent, 1)}%)</div>
          </div>
          <div class="specs-col">
            <div class="specs-label">Volume</div>
            <div class="specs-val">${formatNumber(pResult.totalPlacedVolumeCbm, 2)} / ${selectedUld.maxVolumeCbm} m³</div>
            <div class="specs-sub">(${formatNumber(pResult.volumeUtilizationPercent, 1)}%)</div>
          </div>
          <div class="specs-col">
            <div class="specs-label">Pieces</div>
            <div class="specs-val">${pResult.placedBoxes.length}</div>
          </div>
        </div>
        
        <div class="section-title">Multi-Angle Loading Plan Diagrams</div>
        <div class="diagrams-container">
          <div class="diagram-card">
            <div class="diagram-header">3D Isometric View</div>
            <div class="diagram-wrapper">
              <img src="${images.iso || ''}" class="diagram-img" />
            </div>
            <div class="diagram-footer">Envelope: ${selectedUld.baseLength}x${selectedUld.baseWidth}x${selectedUld.maxHeight} cm | Used: ${Math.round(pUsedL)}x${Math.round(pUsedW)}x${Math.round(pUsedH)} cm | Free above load: ${Math.round(pLeftoverH)} cm</div>
          </div>
          <div class="diagram-card">
            <div class="diagram-header">Top Plan (X-Z)</div>
            <div class="diagram-wrapper">
              <img src="${images.top || ''}" class="diagram-img" />
            </div>
            <div class="diagram-footer">Envelope: ${selectedUld.baseLength}x${selectedUld.baseWidth} cm | Used: ${Math.round(pUsedL)}x${Math.round(pUsedW)} cm</div>
          </div>
          <div class="diagram-card">
            <div class="diagram-header">Front Elevation (X-Y)</div>
            <div class="diagram-wrapper">
              <img src="${images.front || ''}" class="diagram-img" />
            </div>
            <div class="diagram-footer">Envelope: ${selectedUld.baseWidth}x${selectedUld.maxHeight} cm | Used: ${Math.round(pUsedW)}x${Math.round(pUsedH)} cm | Free above load: ${Math.round(pLeftoverH)} cm</div>
          </div>
          <div class="diagram-card">
            <div class="diagram-header">Side Elevation (Z-Y)</div>
            <div class="diagram-wrapper">
              <img src="${images.side || ''}" class="diagram-img" />
            </div>
            <div class="diagram-footer">Envelope: ${selectedUld.baseLength}x${selectedUld.maxHeight} cm | Used: ${Math.round(pUsedL)}x${Math.round(pUsedH)} cm | Free above load: ${Math.round(pLeftoverH)} cm</div>
          </div>
        </div>
        
        <div class="section-title">Loaded Cargo Details (${pResult.placedBoxes.length} Packages)</div>
        <table class="manifest-table">
          <thead>
            <tr>
              <th style="width: 30px; text-align: center;">#</th>
              <th>Description / Note</th>
              <th style="width: 140px;">AWB / Ref</th>
              <th style="width: 150px; text-align: center;">Dimensions (L × W × H)</th>
              <th style="width: 90px; text-align: right;">Weight</th>
              <th style="width: 100px; text-align: center;">Handling</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
        
        ${pResult.unplacedBoxes.length > 0 ? `
        <div class="section-title" style="color: #991b1b; margin-top: 15px;">Unplaced Overflow Cargo Details (${pResult.unplacedBoxes.length} Items)</div>
        <table class="manifest-table" style="border: 1px solid #fee2e2;">
          <thead>
            <tr style="background: #fef2f2; color: #991b1b;">
              <th style="color: #991b1b; font-weight: bold; padding: 6px 10px;">Overflow Description</th>
              <th style="width: 120px; text-align: center; color: #991b1b; font-weight: bold; padding: 6px 10px;">Quantity</th>
              <th style="color: #991b1b; font-weight: bold; padding: 6px 10px; text-align: center;">Left-out Reason</th>
            </tr>
          </thead>
          <tbody>
            ${unplacedRows}
          </tbody>
        </table>
        ` : ''}
        
        <div class="notes-box">
          <div class="notes-title">Loadmaster Notes & Special Advisories</div>
          ${notesContent}
          <span class="notes-footer" style="margin-top: 8px;">Notice: The above layout represents a computed build plan. Direct flight lashing rules, locks securement, and chemical separation limits must be audited on-site before flight gate release.</span>
        </div>
        
        <table class="sign-table">
          <tr>
            <td>
              <div class="sign-line"></div>
              <div class="sign-label">Prepared by (Loadmaster)</div>
              <div class="sign-sub">AeroLoad Loading Specialist System Seal</div>
            </td>
            <td>
              <div class="sign-line"></div>
              <div class="sign-label">Accepted by (Operations)</div>
              <div class="sign-sub">Operations Duty Dispatch Supervisor License</div>
            </td>
          </tr>
        </table>
        
        <div class="footer-stamp">
          Physical build-up manifest. Not a certified load & trim sheet. · Powered by AeroLoad 3D Engine
        </div>
      </div>
      `;
    }).join('');

    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Cargo Load Manifest - ${projectName}</title>
  <style>
    @page { size: A4; margin: 1.2cm 1.5cm; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      font-size: 11px;
      line-height: 1.4;
    }
    .container { max-width: 820px; margin: 0 auto; padding: 10px; }
    .page-break { page-break-before: always; break-before: page; }
    
    /* Header styling matching user reference image */
    .header-table { width: 100%; border-collapse: collapse; border: none; margin-bottom: 5px; }
    .header-table td { border: none; padding: 0; vertical-align: top; }
    .header-logo { font-size: 28px; font-weight: 300; color: #cbd5e1; font-family: "Courier New", Courier, monospace; width: 45px; line-height: 1.1; }
    .header-title-section { padding-left: 10px; }
    .main-title { font-size: 22px; font-weight: 850; color: #0f172a; margin: 0; letter-spacing: -0.5px; text-transform: uppercase; }
    .sub-title { font-size: 11px; color: #64748b; margin: 2px 0 0 0; font-weight: 500; }
    .header-meta { text-align: right; font-size: 10px; color: #334155; }
    .header-meta table { border: none; margin: 0; width: auto; float: right; border-collapse: collapse; }
    .header-meta td { border: none; padding: 1.5px 0 1.5px 20px; text-align: left; font-size: 10px; }
    .header-meta td.val { font-weight: bold; color: #0f172a; text-align: right; }
    
    .divider { border-bottom: 2px solid #0f172a; margin: 15px 0; }
    
    /* Metrics panel resembling user reference card */
    .specs-grid {
      display: table;
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #ffffff;
      margin-bottom: 20px;
      border-collapse: separate;
    }
    .specs-col {
      display: table-cell;
      width: 20%;
      padding: 10px 15px;
      border-right: 1px solid #e2e8f0;
      vertical-align: top;
    }
    .specs-col:last-child { border-right: none; }
    .specs-label { font-size: 8px; font-weight: bold; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 3px; font-family: monospace; }
    .specs-val { font-size: 13px; font-weight: 850; color: #0f172a; margin: 0; }
    .specs-sub { font-size: 9px; color: #475569; margin-top: 1px; font-weight: 500; }
    
    /* Sketch Diagrams Grid */
    .section-title { font-size: 10px; font-weight: bold; color: #1e293b; text-transform: uppercase; letter-spacing: 0.5px; margin: 0 0 8px 0; }
    .diagrams-container { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; }
    .diagram-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      background: #ffffff;
      padding: 10px;
      display: flex;
      flex-direction: column;
    }
    .diagram-header { font-size: 9px; font-weight: bold; color: #334155; text-transform: uppercase; margin-bottom: 6px; letter-spacing: 0.5px; }
    .diagram-wrapper {
      border: 1px solid #f1f5f9;
      background: #f8fafc;
      border-radius: 4px;
      height: 170px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      position: relative;
    }
    .diagram-img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .diagram-footer { font-size: 7.5px; color: #64748b; font-family: monospace; text-align: center; margin-top: 6px; line-height: 1.2; }
    
    /* Tables styling */
    table.manifest-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    table.manifest-table th {
      border-top: 1px solid #cbd5e1;
      border-bottom: 2px solid #0f172a;
      padding: 6px 8px;
      font-size: 9px;
      font-weight: bold;
      color: #475569;
      text-transform: uppercase;
      text-align: left;
    }
    table.manifest-table td {
      border-bottom: 1px solid #e2e8f0;
      padding: 6px 8px;
      font-size: 10px;
      vertical-align: middle;
    }
    table.manifest-table tr:nth-child(even) { background: #f8fafc; }
    
    /* Loadmaster Notes */
    .notes-box {
      border-left: 3px solid #0284c7;
      background: #f0f9ff;
      padding: 10px 15px;
      border-radius: 0 4px 4px 0;
      margin-bottom: 25px;
    }
    .notes-title { font-size: 9px; font-weight: bold; color: #0369a1; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 0.5px; }
    .notes-box ul { margin: 0; padding-left: 15px; font-size: 9px; color: #334155; }
    .notes-box li { margin-bottom: 2px; }
    .notes-footer { font-size: 8px; color: #64748b; font-style: italic; margin-top: 5px; display: block; line-height: 1.3; }
    
    /* Signatures line */
    .sign-table { width: 100%; border-collapse: collapse; margin-top: 30px; margin-bottom: 35px; border: none; }
    .sign-table td { border: none; padding: 0; width: 50%; vertical-align: top; }
    .sign-line { border-bottom: 1px solid #94a3b8; width: 80%; height: 35px; margin-bottom: 5px; }
    .sign-label { font-size: 9px; color: #475569; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; }
    .sign-sub { font-size: 8px; color: #94a3b8; margin-top: 2px; font-family: monospace; }
    
    .footer-stamp { text-align: center; font-size: 8.5px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 10px; margin-top: 20px; font-family: monospace; }
  </style>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 500);
    }
  </script>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AeroLoad_Project_Manifest_${projectName.replace(/[^a-zA-Z0-9]/g, '_')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="app-root-container">
      {/* ---------------- INTERACTIVE IN-APP SCREEN VIEW ---------------- */}
      <div id="main-cockpit" className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col font-sans selection:bg-cyan-900 selection:text-cyan-200 print:hidden">
        
        {/* Executive Header Bar */}
        <header className="h-16 bg-[#1E293B]/95 border-b border-slate-700/80 px-6 flex items-center justify-between shadow-lg sticky top-0 z-50 shrink-0 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-cyan-600 rounded flex items-center justify-center shadow-md text-white">
              <Plane className="w-4 h-4 rotate-45 fill-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white uppercase">
                AeroLoad <span className="text-cyan-400 font-black">3D</span>
              </h1>
            </div>
            <div className="h-4 w-px bg-slate-800 mx-1 hidden sm:block"></div>
            <span className="text-[9px] font-bold font-mono text-slate-500 uppercase tracking-widest hidden sm:inline">
              ULD DISPATCH WORKSPACE
            </span>
          </div>

          {/* Units Switcher and Quick Action Row */}
          <div className="flex items-center gap-3">
            <div className="hidden md:flex flex-col text-[10px] font-mono text-right mr-2">
              <span className="text-slate-500 uppercase font-bold">AIRCRAFT ENVELOPE</span>
              <span className="text-cyan-400 uppercase font-extrabold">
                {selectedAircraft ? selectedAircraft.name : 'GENERAL SPECS'}
              </span>
            </div>

            <div className="flex bg-slate-950/80 p-1 rounded-lg border border-slate-800/80">
              <button
                type="button"
                onClick={() => setUnit('metric')}
                className={`px-3 py-1 text-[11px] font-bold font-mono uppercase rounded transition cursor-pointer ${
                  unit === 'metric'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Metric
              </button>
              <button
                type="button"
                onClick={() => setUnit('imperial')}
                className={`px-3 py-1 text-[11px] font-bold font-mono uppercase rounded transition cursor-pointer ${
                  unit === 'imperial'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Imperial
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 text-xs font-bold uppercase bg-emerald-600 hover:bg-emerald-500 text-white rounded shadow-md border border-emerald-700 transition flex items-center gap-1.5 cursor-pointer"
              title="Print Cargo Manifest Report (includes Sketches)"
            >
              <Printer className="w-3.5 h-3.5 text-white font-black" />
              <span className="hidden sm:inline">Print Report</span>
            </button>

            <button
              type="button"
              onClick={downloadHtmlManifest}
              className="px-3 py-1.5 text-xs font-semibold uppercase bg-slate-800 hover:bg-slate-700 text-slate-200 rounded shadow-md border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              title="Download Interactive Offline HTML Manifest"
            >
              <span className="hidden sm:inline">Download HTML</span>
            </button>

            <button
              type="button"
              onClick={resetManifest}
              className="px-3 py-1.5 text-xs font-semibold uppercase bg-slate-900 hover:bg-slate-800 text-slate-300 rounded border border-slate-800 transition flex items-center gap-1.5 cursor-pointer"
              title="Clear manifest"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          </div>
        </header>

        {/* Main Content Dashboard Layout */}
        <main className="flex-1 p-6 max-w-[1800px] mx-auto w-full flex flex-col gap-6">

          {/* Dispatch Control Desk & Flight Manifest Details */}
          <section id="dispatch-desk-panel" className="bg-[#1E293B] border border-slate-700/80 rounded-xl p-5 shadow-lg flex flex-col gap-4 text-slate-200">
            {/* Top row: Project / Load Name & Dispatch Metadata info */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex-1 flex flex-col gap-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
                  Active Dispatch Mission Title
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g., Project Delta Loading Plan"
                    className="bg-transparent hover:bg-slate-950/35 focus:bg-slate-950 text-base md:text-lg font-bold text-white placeholder-slate-500 rounded px-2 py-1 -ml-2 focus:outline-none focus:ring-1 focus:ring-cyan-500 transition w-full max-w-[500px]"
                    title="Click to rename load project"
                  />
                </div>
              </div>

              {/* Status Indicator */}
              <div className="flex items-center gap-4 shrink-0 self-start lg:self-center font-mono text-[11px]">
                <div className="flex flex-col text-right">
                  <span className="text-slate-500 font-bold uppercase">SYSTEM STATUS</span>
                  <span className="text-cyan-400 font-black flex items-center gap-1.5 justify-end">
                    <span className="w-2 h-2 rounded-full bg-cyan-500 shadow-glow animate-pulse"></span>
                    READY TO SHIP
                  </span>
                </div>
              </div>
            </div>

            {/* Flight manifests dispatcher form inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end relative">
              
              {/* Airline / Operator custom searchable dropdown */}
              <div className="flex flex-col gap-1.5 lg:col-span-2 relative">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                  Select operator / airline
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAirlineDropdownOpen(!airlineDropdownOpen)}
                    className="w-full bg-slate-950/90 border border-slate-700 hover:border-slate-500 text-slate-100 text-xs rounded-lg px-3 py-2.5 flex items-center justify-between transition cursor-pointer font-bold text-left"
                  >
                    <span className="truncate flex items-center gap-2">
                      {selectedAirline ? (
                        <>
                          <img
                            src={`https://images.kiwi.com/airlines/64/${airlineCode}.png`}
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                            alt={selectedAirline}
                            className="w-5 h-5 object-contain rounded bg-white p-0.5 shrink-0"
                          />
                          <span className="truncate">{selectedAirline} ({airlineCode})</span>
                        </>
                      ) : (
                        <span>✈️ Select Operator / Airline</span>
                      )}
                    </span>
                    <span className="text-slate-400 ml-2">▼</span>
                  </button>

                  {airlineDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setAirlineDropdownOpen(false)}></div>
                      <div className="absolute left-0 right-0 mt-1 bg-slate-950 border border-slate-700 rounded-lg shadow-2xl z-50 p-2 flex flex-col gap-2 max-h-[280px]">
                        <input
                          type="text"
                          value={airlineSearchQuery}
                          onChange={(e) => setAirlineSearchQuery(e.target.value)}
                          placeholder="Search airline name or country..."
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                          autoFocus
                        />
                        <div className="overflow-y-auto flex-1 flex flex-col gap-0.5 scrollbar-thin max-h-[200px]">
                          {filteredAirlines.length === 0 ? (
                            <span className="text-[11px] text-slate-500 italic p-3 text-center">No airlines matched search</span>
                          ) : (
                            filteredAirlines.map((airline) => (
                              <button
                                key={airline.iataCode + '-' + airline.name}
                                type="button"
                                onClick={() => {
                                  setSelectedAirline(airline.name);
                                  setAirlineCode(airline.iataCode);
                                  setAirlineDropdownOpen(false);
                                  setAirlineSearchQuery('');
                                }}
                                className="w-full text-left px-2 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded transition flex items-center justify-between cursor-pointer"
                              >
                                <div className="flex items-center gap-2 truncate flex-1 mr-2">
                                  <img
                                    src={`https://images.kiwi.com/airlines/64/${airline.iataCode}.png`}
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).style.display = 'none';
                                    }}
                                    alt={airline.name}
                                    className="w-4 h-4 object-contain rounded bg-white p-0.5 shrink-0"
                                  />
                                  <span className="truncate font-semibold">{airline.name}</span>
                                </div>
                                <span className="text-[10px] font-bold font-mono text-cyan-400 bg-cyan-950/80 border border-cyan-800/50 px-1.5 py-0.2 rounded shrink-0 ml-2">
                                  {airline.iataCode}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Airline Code & Flight number block */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                  Flight Number
                </label>
                <div className="flex items-stretch">
                  <div className="bg-slate-900 border border-slate-700 border-r-0 rounded-l-lg px-3.5 flex items-center justify-center text-xs font-mono font-black text-cyan-400 select-none bg-cyan-950/20" title="IATA carrier code auto-selected">
                    {airlineCode || '--'}
                  </div>
                  <input
                    type="text"
                    value={flightNumber}
                    onChange={(e) => setFlightNumber(e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                    placeholder="e.g., 741"
                    className="w-full bg-slate-950/90 border border-slate-700 hover:border-slate-600 focus:border-cyan-500 text-slate-100 text-xs rounded-r-lg px-3 py-2.5 focus:outline-none transition font-mono font-bold"
                  />
                </div>
              </div>

              {/* Prepared By input field */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                  Prepared By (Loadmaster)
                </label>
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  placeholder="Loadmaster Name"
                  className="w-full bg-slate-950/90 border border-slate-700 hover:border-slate-600 focus:border-cyan-500 text-slate-100 text-xs rounded-lg px-3 py-2.5 focus:outline-none transition font-bold"
                />
              </div>

              {/* Date selector field */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                  Loading Date
                </label>
                <input
                  type="date"
                  value={projectDate}
                  onChange={(e) => setProjectDate(e.target.value)}
                  className="w-full bg-slate-950/90 border border-slate-700 hover:border-slate-600 focus:border-cyan-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none transition font-mono font-bold cursor-pointer"
                />
              </div>

            </div>
          </section>
          
          {/* KPI Dashboard Grid Row */}
          <section id="kpi-panel" className="grid grid-cols-1 md:grid-cols-4 gap-4">
            
            {/* Volume KPI Card */}
            <div className="bg-[#1E293B] border border-cyan-500/20 p-5 rounded-xl shadow-md flex items-center justify-between hover:border-cyan-500/40 transition duration-300">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold font-mono uppercase text-slate-400 tracking-wider">
                  Volume Utilization
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-cyan-400 font-mono">
                    {formatNumber(packingResult.volumeUtilizationPercent, 1)}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {displayTotalVolume} of {displayVolumeLimit}
                </p>
              </div>
              {/* Visual Circular Gauge */}
              <div className="relative w-14 h-14 shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-800/50"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-cyan-450 transition-all duration-500"
                    strokeWidth="3.5"
                    strokeDasharray={`${packingResult.volumeUtilizationPercent}, 100`}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Inbox className="w-4 h-4 text-cyan-400" />
                </div>
              </div>
            </div>

            {/* Weight KPI Card */}
            <div className="bg-[#1E293B] border border-amber-500/20 p-5 rounded-xl shadow-md flex items-center justify-between hover:border-amber-500/40 transition duration-300">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold font-mono uppercase text-slate-400 tracking-wider">
                  Weight Utilization
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-amber-400 font-mono">
                    {formatNumber(packingResult.weightUtilizationPercent, 1)}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {displayTotalWeight} of {displayPayloadLimit}
                </p>
              </div>
              <div className="relative w-14 h-14 shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-800/50"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-amber-500 transition-all duration-500"
                    strokeWidth="3.5"
                    strokeDasharray={`${packingResult.weightUtilizationPercent}, 100`}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Weight className="w-4 h-4 text-amber-500" />
                </div>
              </div>
            </div>

            {/* Placed Pieces KPI Card */}
            <div className="bg-[#1E293B] border border-violet-500/20 p-5 rounded-xl shadow-md flex items-center justify-between hover:border-violet-500/40 transition duration-300">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold font-mono uppercase text-slate-400 tracking-wider">
                  Cargo Load Count
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-violet-400 font-mono">
                    {packingResult.placedBoxes.length} / {totalManifestItemsCount}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">pcs loaded</span>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {totalManifestItemsCount - packingResult.placedBoxes.length} unplaced pieces remaining
                </p>
              </div>
              <div className="p-3 bg-violet-950/40 border border-violet-800/60 rounded-full text-violet-400">
                <Layers className="w-5 h-5" />
              </div>
            </div>

            {/* Leftover Space / Clearance KPI Card */}
            <div className="bg-[#1E293B] border border-[#10B981]/20 p-5 rounded-xl shadow-md flex items-center justify-between hover:border-[#10B981]/40 transition duration-300">
              <div className="flex flex-col gap-1 w-full">
                <span className="text-[10px] font-bold font-mono uppercase text-slate-400 tracking-wider">
                  Remaining Clearance
                </span>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-sm font-bold text-emerald-400 font-mono">
                    L: {toUnitApp(leftoverL)} | W: {toUnitApp(leftoverW)} | H: {toUnitApp(leftoverH)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 leading-tight mt-1.5">
                  Adhere to official loadmaster weight sheets for certified flight dispatch.
                </p>
              </div>
              <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-full text-[#10B981] shrink-0">
                <Info className="w-5 h-5" />
              </div>
            </div>

          </section>

          {/* Triple Column Operational Control Center Workspace */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left Column (4/12 width on desktop, 3/12 on large screens): Aircraft Selection & Manifest Builder */}
            <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-6">
              <UldSelector
                selectedUld={selectedUld}
                setSelectedUld={setSelectedUld}
                selectedAircraft={selectedAircraft}
                setSelectedAircraft={setSelectedAircraft}
                unit={unit}
              />
              <CargoForm
                cargoItems={cargoItems}
                setCargoItems={setCargoItems}
                unit={unit}
                loadmasterNotes={loadmasterNotes}
                setLoadmasterNotes={setLoadmasterNotes}
              />
            </div>

            {/* Center Column (5/12 width on desktop, 6/12 on large screens): Interactive 3D Canvas visualizer */}
            <div className="lg:col-span-5 xl:col-span-6 flex flex-col gap-6">
              
              {/* Pallet Selector Control and Pallet ID editor */}
              <div className="bg-[#1E293B] border border-slate-700/80 rounded-xl p-4 flex flex-col gap-4 shadow-sm">
                
                {/* Active Tabs */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Active Load Surface</span>
                    <span className="text-xs text-slate-300 font-semibold">
                      {packingResultsList.length > 1 ? `⚠️ Multi-Pallet Load (${packingResultsList.length} ULDs)` : 'Single Pallet Operations'}
                    </span>
                  </div>
                  
                  <div className="flex flex-wrap bg-slate-950/80 p-1 rounded border border-slate-800/80 gap-1 w-full sm:w-auto">
                    {packingResultsList.map((pr, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActivePalletIndex(idx)}
                        className={`flex-1 sm:flex-none px-2.5 py-1.5 text-[10px] font-mono uppercase rounded transition-all cursor-pointer text-center font-bold ${
                          activePalletIndex === idx
                            ? 'bg-cyan-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850/50'
                        }`}
                      >
                        PLT {idx + 1} ({formatNumber(pr.result.volumeUtilizationPercent, 0)}%)
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editable Pallet ID Number input */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex-1 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                      <Edit3 className="w-3 h-3 text-cyan-400" />
                      <span>Pallet/ULD Label (Custom ID)</span>
                    </div>
                    <input
                      type="text"
                      value={palletLabels[activePalletIndex] || `PLT-747-${String(activePalletIndex + 1).padStart(2, '0')}`}
                      onChange={(e) => {
                        setPalletLabels(prev => ({
                          ...prev,
                          [activePalletIndex]: e.target.value
                        }));
                      }}
                      className="bg-slate-950/80 border border-slate-800 rounded px-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500 focus:bg-slate-950 font-bold"
                      placeholder="e.g., PLT-747-01"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="sm:self-end py-1.5 px-3.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded flex items-center justify-center gap-2 cursor-pointer transition uppercase tracking-wider shadow-md"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Manifest</span>
                  </button>
                </div>

              </div>

              {/* Visualizer Widget */}
              <CargoVisualizer
                ref={visualizerRef}
                uld={selectedUld}
                placedBoxes={packingResult.placedBoxes}
                cog={packingResult.centerOfGravity}
                unit={unit}
              />

              {/* Unplaced / Leftover Alert Panel */}
              {packingResult.unplacedBoxes.length > 0 && (
                <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-5 flex items-start gap-3.5 shadow-sm">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5 animate-pulse" />
                  <div className="flex-1 text-xs flex flex-col gap-1.5">
                    <span className="font-bold text-amber-400">Unplaced Cargo Warning ({packingResult.unplacedBoxes.reduce((s, u)=>s+u.count, 0)} Pcs left out):</span>
                    <p className="text-slate-300 leading-relaxed font-medium">
                      Some items could not be packed into the current ULD contour envelope due to space boundaries or physical restrictions.
                    </p>
                    <div className="flex flex-col gap-1.5 mt-2 bg-slate-950/90 p-3 rounded-lg border border-slate-800 max-h-[160px] overflow-y-auto shadow-inner">
                      {packingResult.unplacedBoxes.map((u, i) => (
                        <div key={i} className="flex justify-between items-start gap-4 text-[10px] text-slate-300 font-mono">
                          <span className="font-semibold truncate">{u.count}x {u.description}</span>
                          <span className="text-right text-amber-400 uppercase font-bold">{u.reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column (3/12 width on desktop, 3/12 on large screens): AI Advisor analysis */}
            <div className="lg:col-span-3 xl:col-span-3">
              <AIAdvisor
                uld={selectedUld}
                cargo={cargoItems}
                result={packingResult}
                onDownloadManifest={downloadHtmlManifest}
              />
            </div>

          </section>

        </main>

        {/* Modern Dashboard Footer */}
        <footer className="h-12 bg-[#1E293B]/95 border-t border-slate-700/80 flex items-center justify-between px-6 shrink-0 text-[10px] text-slate-500 font-mono tracking-wider mt-12">
          <div className="flex gap-6 uppercase font-semibold">
            <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>SYSTEM STATE: ACTIVE</span>
            <span>CLOUD SYNC: ONLINE</span>
            <span>IATA DATABASE: OK</span>
          </div>
          <div className="hidden sm:flex items-center gap-4">
            <span className="italic text-slate-600">Ready for flight dispatch operation...</span>
          </div>
        </footer>

      </div>


      {/* ---------------- -------------------------------- ---------------- */}
      {/* ---------------- IATA COMPLIANT PRINTABLE MANIFEST ---------------- */}
      {/* ---------------- -------------------------------- ---------------- */}
      <div className="hidden print:block bg-white text-black font-sans text-xs leading-normal">
        {packingResultsList.map((palletItem, index) => {
          const pResult = palletItem.result;
          const uldName = palletLabels[index] || `PLT-747-${String(index + 1).padStart(2, '0')}`;
          
          const pUsedW = pResult.placedBoxes.reduce((max, box) => Math.max(max, box.x + box.w), 0);
          const pUsedH = pResult.placedBoxes.reduce((max, box) => Math.max(max, box.y + box.h), 0);
          const pUsedL = pResult.placedBoxes.reduce((max, box) => Math.max(max, box.z + box.l), 0);

          const pLeftoverW = Math.max(0, selectedUld.baseWidth - pUsedW);
          const pLeftoverH = Math.max(0, selectedUld.maxHeight - pUsedH);
          const pLeftoverL = Math.max(0, selectedUld.baseLength - pUsedL);

          return (
            <div key={index} className={`p-10 max-w-[21cm] mx-auto ${index > 0 ? 'break-before-page' : ''}`}>
              
              {/* Page Indicator */}
              <div className="text-right font-mono text-[9px] text-slate-500 mb-2 font-bold uppercase">
                Pallet profile {index + 1} of {packingResultsList.length}
              </div>

              {/* Document Header Logo & Title */}
              <div className="flex items-start justify-between border-b-4 border-slate-800 pb-5 mb-6">
                <div className="flex items-center gap-4">
                  {airlineCode && (
                    <img
                      src={`https://images.kiwi.com/airlines/64/${airlineCode}.png`}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                      alt={selectedAirline || ''}
                      className="w-12 h-12 object-contain bg-white rounded border border-slate-200 p-1 shrink-0"
                    />
                  )}
                  <div className="flex flex-col gap-1">
                    <span className="text-lg font-black tracking-wider uppercase font-sans text-slate-900">GLOBAL AIR LOGISTICS</span>
                    <span className="text-[10px] font-bold text-slate-500 font-mono uppercase tracking-widest">AeroLoad Loading & Dispatch Division</span>
                    <span className="text-[9px] text-slate-400 font-mono">SYSTEM SPECIFICATION: STANDARD IATA COMPLIANT</span>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end gap-1">
                  <span className="bg-slate-800 text-white px-2.5 py-1 text-[10px] font-black uppercase rounded tracking-wider mb-1">CARGO DISPATCH MANIFEST</span>
                  <span className="text-[10px] font-mono font-bold text-slate-800">OPERATOR: {selectedAirline || '—'}</span>
                  <span className="text-[10px] font-mono font-bold text-slate-800">FLIGHT: {airlineCode}{flightNumber ? ' ' + flightNumber : '—'}</span>
                  <span className="text-[10px] font-mono mt-1 font-bold">DATE: {projectDate || new Date().toLocaleDateString()}</span>
                  <span className="text-[9px] font-mono text-slate-500">PRINTED TIME: {new Date().toLocaleTimeString()}</span>
                </div>
              </div>

              {/* Shipment Metadata Table */}
              <div className="grid grid-cols-2 gap-6 mb-6">
                
                <div className="border border-slate-300 rounded p-3 bg-slate-50/50">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase font-mono mb-2 tracking-wider border-b border-slate-200 pb-1">Container Profile Specs</h4>
                  <table className="w-full text-left border-collapse">
                    <tbody>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">ULD Type Code:</td>
                        <td className="py-1 text-right font-black text-slate-800">{selectedUld.iataCode} - {selectedUld.name}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Gross Dim Base:</td>
                        <td className="py-1 text-right font-mono font-bold text-slate-800">{selectedUld.baseLength}x{selectedUld.baseWidth}x{selectedUld.maxHeight} cm</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Max Volume Limit:</td>
                        <td className="py-1 text-right font-mono font-bold text-slate-800">{selectedUld.maxVolumeCbm} m³</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Max Payload Weight:</td>
                        <td className="py-1 text-right font-mono font-bold text-slate-800">{selectedUld.maxWeightKg} kg</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="border border-slate-300 rounded p-3 bg-slate-50/50">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase font-mono mb-2 tracking-wider border-b border-slate-200 pb-1">Primary Loaded Metrics</h4>
                  <table className="w-full text-left border-collapse">
                    <tbody>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Active Pallet ID:</td>
                        <td className="py-1 text-right font-mono font-black text-cyan-700 uppercase bg-cyan-50 px-1 py-0.5 rounded border border-cyan-100">{uldName}</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Volume Utilization:</td>
                        <td className="py-1 text-right font-mono font-black text-slate-800">{formatNumber(pResult.volumeUtilizationPercent, 1)}% ({formatNumber(pResult.totalPlacedVolumeCbm, 2)} m³)</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Weight Payload:</td>
                        <td className="py-1 text-right font-mono font-black text-slate-800">{formatNumber(pResult.weightUtilizationPercent, 1)}% ({formatNumber(pResult.totalPlacedWeightKg, 1)} kg)</td>
                      </tr>
                      <tr>
                        <td className="py-1 font-bold text-slate-500 font-mono text-[10px] uppercase">Envelope Status:</td>
                        <td className="py-1 text-right font-bold uppercase text-emerald-700">HANDOVER ADVICE</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

              </div>

              {/* Physical Load Footprint & Leftover Clearance */}
              <div className="border border-slate-300 rounded p-4 mb-6 bg-slate-50/20">
                <h4 className="text-[10px] font-bold text-slate-800 uppercase font-mono tracking-wider mb-2 border-b border-slate-200 pb-1 flex items-center gap-1">
                  Physical Load footprint and leftover clearance
                </h4>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="border border-slate-200/60 p-2 rounded bg-white">
                    <span className="text-[8px] font-bold text-slate-400 uppercase font-mono">USED DIMENSIONS</span>
                    <p className="text-sm font-black text-slate-800 font-mono mt-1">{Math.round(pUsedL)} x {Math.round(pUsedW)} x {Math.round(pUsedH)} cm</p>
                  </div>
                  <div className="border border-slate-200/60 p-2 rounded bg-white">
                    <span className="text-[8px] font-bold text-slate-400 uppercase font-mono">LEFTOVER CLEARANCE</span>
                    <p className="text-sm font-black text-slate-800 font-mono mt-1">{Math.round(pLeftoverL)} x {Math.round(pLeftoverW)} x {Math.round(pLeftoverH)} cm</p>
                  </div>
                  <div className="border border-slate-200/60 p-2 rounded bg-white">
                    <span className="text-[8px] font-bold text-slate-400 uppercase font-mono">OPERATIONAL STATUS</span>
                    <p className="text-xs font-black text-emerald-700 uppercase mt-1.5">READY FOR DISPATCH</p>
                  </div>
                </div>
              </div>

              {/* Main Loaded Items Table */}
              <div className="mb-6">
                <h4 className="text-[10px] font-bold text-slate-800 uppercase font-mono tracking-wider mb-2 border-b border-slate-300 pb-1">Loaded Cargo Manifest details ({pResult.placedBoxes.length} Packages)</h4>
                <table className="w-full text-left border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-mono text-[9px] uppercase text-slate-600">
                      <th className="p-2 border-r border-slate-300 text-center w-8">Seq</th>
                      <th className="p-2 border-r border-slate-300">Description</th>
                      <th className="p-2 border-r border-slate-300 w-28">AWB / Client Ref</th>
                      <th className="p-2 border-r border-slate-300 text-center w-16">Size (cm)</th>
                      <th className="p-2 border-r border-slate-300 text-center w-14">Weight (kg)</th>
                      <th className="p-2 text-center w-14">Hazard Class</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pResult.placedBoxes.map((box) => (
                      <tr key={box.id} className="border-b border-slate-200 text-[10px] hover:bg-slate-50">
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-slate-500">{box.sequence}</td>
                        <td className="p-2 border-r border-slate-200 font-bold text-slate-800">{box.description}</td>
                        <td className="p-2 border-r border-slate-200 font-mono uppercase font-semibold text-slate-600">{box.reference || 'AWB-GEN-9912'}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-600">{box.l}x{box.w}x{box.h}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-800 font-bold">{box.weight} kg</td>
                        <td className="p-2 text-center">
                          <span className="text-[8px] font-mono font-bold uppercase text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {box.hazardClass && box.hazardClass !== 'none' ? box.hazardClass.replace('-', ' ') : 'General'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Unplaced Overflow Cargo (If Any) */}
              {pResult.unplacedBoxes.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-[10px] font-bold text-red-700 uppercase font-mono tracking-wider mb-2 border-b border-red-300 pb-1">Unplaced Overflow Cargo Details (Left out)</h4>
                  <table className="w-full text-left border-collapse border border-red-200">
                    <thead>
                      <tr className="bg-red-50 border-b border-red-200 font-mono text-[9px] uppercase text-red-800">
                        <th className="p-2 border-r border-red-200">Cargo Description</th>
                        <th className="p-2 border-r border-red-200 text-center w-16">Left Qty</th>
                        <th className="p-2 text-center">Reason Left Out</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pResult.unplacedBoxes.map((u, i) => (
                        <tr key={i} className="border-b border-red-100 text-[10px] text-slate-700">
                          <td className="p-2 border-r border-red-100 font-semibold">{u.description}</td>
                          <td className="p-2 border-r border-red-100 text-center font-mono font-bold text-red-700">{u.count} Pcs</td>
                          <td className="p-2 text-center text-red-800 font-mono uppercase text-[9px] font-bold">{u.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Loadmaster Notes & Security Directives */}
              <div className="border border-slate-300 rounded p-4 mb-6 bg-slate-50/20 break-inside-avoid">
                <h4 className="text-[10px] font-bold text-slate-800 uppercase font-mono tracking-wider mb-2 border-b border-slate-200 pb-1">
                  Loadmaster Notes & Special Advisories
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                  {loadmasterNotes.trim() || 'No custom dispatch notes specified for this build plan. Standard loadmaster security directives apply.'}
                </p>
              </div>

              {/* Operational Signatures and Verification Check blocks */}
              <div className="mt-12 pt-8 border-t border-slate-400 grid grid-cols-2 gap-12 text-center text-[10px]">
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-48 h-px bg-slate-400 mb-2"></div>
                  <span className="font-bold text-slate-700 uppercase tracking-wider font-mono">Loadmaster Representative Signature</span>
                  <span className="text-slate-400 font-mono">IATA Certified License Identifier</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-48 h-px bg-slate-400 mb-2"></div>
                  <span className="font-bold text-slate-700 uppercase tracking-wider font-mono">Operations Dispatch Officer Sign-off</span>
                  <span className="text-slate-400 font-mono">Global Flight Control Approval Seal</span>
                </div>
              </div>

              {/* Security Warning Footnote */}
              <div className="mt-12 text-center text-[8px] text-slate-400 leading-normal border-t border-slate-200 pt-3">
                SECURITY NOTICE: This layout report is technically calculated. Physical verification of load lock dog clamps, tie-down strap lashing tension, and dangerous goods physical separation limits should be conducted at target cargo gates prior to flight.
              </div>

            </div>
          );
        })}
      </div>

      {/* ---------------- -------------------------------- ---------------- */}
      {/* ---------------- PRINT & EXPORT HELP CENTER MODAL ---------------- */}
      {/* ---------------- -------------------------------- ---------------- */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in print:hidden">
          <div className="bg-[#1E293B] border border-slate-700 max-w-md w-full rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-slate-100">
            <div className="flex items-start justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Print & Export Center</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="text-slate-400 hover:text-white text-base font-bold cursor-pointer transition"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div className="bg-emerald-950/40 border border-emerald-800/40 p-3 rounded-lg flex gap-2.5 text-xs leading-relaxed text-emerald-300">
                <Info className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                <div className="flex flex-col gap-1">
                  <span className="font-bold">IATA Document Manifest Prepared!</span>
                  <span>Browser sandboxes block direct print dialog popups inside iframe previews. Use the green download button below instead!</span>
                </div>
              </div>

              <div className="border border-slate-800 rounded-lg p-3 bg-slate-900/60 flex flex-col gap-2 text-xs font-mono">
                <div className="flex justify-between border-b border-slate-800 pb-1 text-[10px] text-slate-400 font-bold uppercase">
                  <span>Manifest Parameter</span>
                  <span>Active Plan State</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pallet Label ID:</span>
                  <span className="text-cyan-400 font-bold">{palletLabels[activePalletIndex] || `PLT-747-${String(activePalletIndex + 1).padStart(2, '0')}`}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Loaded Packages:</span>
                  <span className="text-slate-200 font-bold">{packingResult.placedBoxes.length} Pcs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Weight:</span>
                  <span className="text-slate-200 font-bold">{displayTotalWeight}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Volume:</span>
                  <span className="text-slate-200 font-bold">{displayTotalVolume}</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-normal">
                Click <strong>Download Print-Ready Manifest</strong> to export a pristine HTML file designed to match your layout. Open it in any browser and press <kbd className="bg-slate-950 text-slate-300 px-1 py-0.5 rounded text-[9px] border border-slate-800">Ctrl + P</kbd> to save a gorgeous, high-fidelity PDF!
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 border-t border-slate-800 pt-3.5">
              <button
                type="button"
                onClick={() => {
                  downloadHtmlManifest();
                  setIsPrintModalOpen(false);
                }}
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-2 transition uppercase tracking-wider cursor-pointer shadow-md"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Download Manifest</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.print();
                  } catch (e) {
                    console.error(e);
                  }
                }}
                className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 transition uppercase tracking-wider cursor-pointer border border-slate-700"
              >
                <span>Retry Print</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="py-2 px-3 bg-slate-900 hover:bg-slate-950 text-slate-400 font-semibold rounded-lg text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
