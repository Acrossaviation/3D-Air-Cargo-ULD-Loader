import { UldType, AircraftType, CargoUnit } from '../types';
import { STANDARD_ULDS, STANDARD_AIRCRAFT, formatNumber } from '../data/ulds';
import { Plane, Inbox, Sparkles, Scale, Info } from 'lucide-react';
import { useState } from 'react';

interface UldSelectorProps {
  selectedUld: UldType;
  setSelectedUld: (uld: UldType) => void;
  selectedAircraft: AircraftType | null;
  setSelectedAircraft: (ac: AircraftType | null) => void;
  unit: CargoUnit;
}

export default function UldSelector({
  selectedUld,
  setSelectedUld,
  selectedAircraft,
  setSelectedAircraft,
  unit,
}: UldSelectorProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'pallet' | 'container'>('all');

  // Filter ULDs based on active aircraft and category
  const filteredUlds = STANDARD_ULDS.filter((uld) => {
    if (selectedAircraft && !selectedAircraft.compatibleUldIds.includes(uld.id)) {
      return false;
    }
    if (categoryFilter !== 'all' && uld.category !== categoryFilter) {
      return false;
    }
    return true;
  });

  const handleAircraftChange = (acId: string) => {
    if (acId === 'all') {
      setSelectedAircraft(null);
    } else {
      const ac = STANDARD_AIRCRAFT.find((a) => a.id === acId) || null;
      setSelectedAircraft(ac);
      // Auto-select first compatible ULD if current selected is not compatible
      if (ac && !ac.compatibleUldIds.includes(selectedUld.id)) {
        const firstComp = STANDARD_ULDS.find((u) => ac.compatibleUldIds.includes(u.id));
        if (firstComp) setSelectedUld(firstComp);
      }
    }
  };

  // Convert ULD dimensions for UI display
  const getDisplayDims = (uld: UldType) => {
    if (unit === 'metric') {
      return `${uld.baseLength} x ${uld.baseWidth} x ${uld.maxHeight} cm`;
    } else {
      const w = Math.round(uld.baseWidth / 2.54);
      const l = Math.round(uld.baseLength / 2.54);
      const h = Math.round(uld.maxHeight / 2.54);
      return `${l}" x ${w}" x ${h}"`;
    }
  };

  const getDisplayWeight = (kg: number) => {
    if (unit === 'metric') {
      return `${formatNumber(kg, 0)} kg`;
    } else {
      return `${formatNumber(kg * 2.20462262, 0)} lbs`;
    }
  };

  const getDisplayVolume = (cbm: number) => {
    if (unit === 'metric') {
      return `${formatNumber(cbm, 1)} m³`;
    } else {
      return `${formatNumber(cbm * 35.3146667, 1)} ft³`;
    }
  };  return (
    <div id="uld-selector-panel" className="bg-[#1E293B] border border-slate-700/80 rounded-xl p-5 flex flex-col gap-5 shadow-lg h-full text-slate-200">
      {/* Selector Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Plane className="w-4 h-4 text-cyan-400 fill-cyan-500/10" />
            IATA ULD Registry
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Select aircraft carrier to load compatible containers.
          </p>
        </div>
      </div>

      {/* Aircraft Filter Dropdown */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans">
          Carrier Profile Filter
        </label>
        <div className="relative">
          <select
            value={selectedAircraft?.id || 'all'}
            onChange={(e) => handleAircraftChange(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg px-3 py-2.5 appearance-none focus:outline-none focus:border-cyan-500 transition cursor-pointer font-bold"
          >
            <option value="all" className="bg-slate-900 text-slate-200">🌍 Global Specification (All Types)</option>
            {STANDARD_AIRCRAFT.map((ac) => (
              <option key={ac.id} value={ac.id} className="bg-slate-900 text-slate-200">
                ✈️ {ac.name} ({ac.category.toUpperCase()})
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
            <Plane className="w-3.5 h-3.5 rotate-90" />
          </div>
        </div>

        {selectedAircraft && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-[11px] text-slate-400 flex items-start gap-2 mt-1 leading-relaxed">
            <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-300">Aircraft limits:</span>{' '}
              {selectedAircraft.description} Payload up to{' '}
              <span className="text-cyan-400 font-bold font-mono">{formatNumber(selectedAircraft.maxPayloadKg, 0)} kg</span>.
            </div>
          </div>
        )}
      </div>

      {/* Uld Category Tabs */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          ULD Category Filter
        </label>
        <div className="grid grid-cols-3 bg-slate-950/80 p-1 rounded-lg border border-slate-800/80">
          {(['all', 'pallet', 'container'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setCategoryFilter(tab)}
              className={`py-1 text-xs font-mono uppercase rounded transition cursor-pointer font-bold ${
                categoryFilter === tab
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'all' ? 'All' : tab + 's'}
            </button>
          ))}
        </div>
      </div>

      {/* Uld Catalog Grid */}
      <div className="flex-1 flex flex-col gap-2">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Compatible Cargo ULDs ({filteredUlds.length})
        </label>
        <div className="flex-1 overflow-y-auto max-h-[300px] pr-1 scrollbar-thin flex flex-col gap-2.5">
          {filteredUlds.map((uld) => {
            const isSelected = selectedUld.id === uld.id;
            return (
              <div
                key={uld.id}
                onClick={() => setSelectedUld(uld)}
                className={`border text-left rounded-lg p-3.5 cursor-pointer transition flex flex-col gap-2 ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-500 shadow-md text-slate-100'
                    : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/80 text-slate-300'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded font-mono uppercase ${
                        uld.category === 'container'
                          ? 'bg-purple-950/80 text-purple-300 border border-purple-800/50'
                          : 'bg-cyan-950/80 text-cyan-300 border border-cyan-800/50'
                      }`}
                    >
                      {uld.iataCode}
                    </span>
                    <h4 className="text-xs font-bold text-slate-200">{uld.name}</h4>
                  </div>
                  {isSelected && (
                    <div className="w-2 h-2 rounded-full bg-cyan-400 self-center shadow-glow"></div>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 leading-normal line-clamp-2">
                  {uld.description}
                </p>

                {/* Specs Pill List */}
                <div className="grid grid-cols-3 gap-1 border-t border-slate-800/80 pt-2 mt-1">
                  <div className="flex flex-col">
                    <span className="text-[8px] font-mono text-slate-400 uppercase font-bold">Max Net</span>
                    <span className="text-[11px] font-bold font-mono text-slate-200">
                      {getDisplayWeight(uld.maxWeightKg - uld.tareWeightKg)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[8px] font-mono text-slate-400 uppercase font-bold">Volume</span>
                    <span className="text-[11px] font-bold font-mono text-slate-200">
                      {getDisplayVolume(uld.maxVolumeCbm)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[8px] font-mono text-slate-400 uppercase font-bold">Tare WT</span>
                    <span className="text-[11px] font-bold font-mono text-slate-200">
                      {getDisplayWeight(uld.tareWeightKg)}
                    </span>
                  </div>
                </div>

                <div className="text-[10px] font-mono text-slate-400 bg-slate-950/60 px-2 py-1 rounded border border-slate-800/80 flex items-center justify-between mt-1">
                  <span>Footprint Dimension:</span>
                  <span className="font-bold text-cyan-400">{getDisplayDims(uld)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
