import React, { useState, useEffect } from 'react';
import { CargoItem, CargoUnit } from '../types';
import { Plus, Trash2, ListOrdered, ClipboardList, Sparkles, Edit3, X, Check, HelpCircle } from 'lucide-react';

interface CargoFormProps {
  cargoItems: CargoItem[];
  setCargoItems: (items: CargoItem[]) => void;
  unit: CargoUnit;
  loadmasterNotes: string;
  setLoadmasterNotes: (notes: string) => void;
}

// Highly visible, contrasting color presets for light-theme 3D rendering
const COLOR_PALETTE = [
  '#0EA5E9', // sky-500
  '#10B981', // emerald-500
  '#EC4899', // pink-500
  '#F59E0B', // amber-500
  '#8B5CF6', // violet-500
  '#EF4444', // red-500
  '#3B82F6', // blue-500
  '#F97316', // orange-500
];

export const getHazardLabel = (h: string) => {
  if (!h || h === 'none') return '';
  if (h === 'IATA-Class1') return '💥 Class 1 Explosives';
  if (h === 'IATA-Class2.1') return '🔥 Class 2.1 Flammable Gas';
  if (h === 'IATA-Class2.2') return '🎈 Class 2.2 Non-Flammable Gas';
  if (h === 'IATA-Class2.3') return '💀 Class 2.3 Toxic Gas';
  if (h === 'IATA-Class3') return '⛽ Class 3 Flammable Liquids';
  if (h === 'IATA-Class4.1') return '🧱 Class 4.1 Flammable Solids';
  if (h === 'IATA-Class4.2') return '⚡ Class 4.2 Spontaneously Combustible';
  if (h === 'IATA-Class4.3') return '💦 Class 4.3 Dangerous When Wet';
  if (h === 'IATA-Class5.1') return '🧪 Class 5.1 Oxidizers';
  if (h === 'IATA-Class5.2') return '🧬 Class 5.2 Organic Peroxides';
  if (h === 'IATA-Class6.1') return '☣️ Class 6.1 Toxic Substances';
  if (h === 'IATA-Class6.2') return '🦠 Class 6.2 Infectious';
  if (h === 'IATA-Class7') return '☢️ Class 7 Radioactive Material';
  if (h === 'IATA-Class8') return '🧪 Class 8 Corrosives';
  if (h === 'IATA-Class9') return '🔋 Class 9 Miscellaneous (inc. Lithium)';
  if (h === 'Perishable') return '❄️ PER - Perishable Cargo';
  if (h === 'Fragile') return '💎 PIL - Fragile';
  if (h === 'Live-Animals') return '🐾 AVI - Live Animals';
  if (h === 'Heavy-Cargo') return '⚙️ HEAVY - Heavy Cargo';
  return h.replace('-', ' ');
};

export default function CargoForm({ cargoItems, setCargoItems, unit, loadmasterNotes, setLoadmasterNotes }: CargoFormProps) {
  // Editing state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  // Form input states (entered in active UI unit)
  const [desc, setDesc] = useState<string>('');
  const [qty, setQty] = useState<number>(5);
  const [length, setLength] = useState<number>(40);
  const [width, setWidth] = useState<number>(30);
  const [height, setHeight] = useState<number>(30);
  const [weight, setWeight] = useState<number>(12);
  const [isStackable, setIsStackable] = useState<boolean>(true);
  const [canTilt, setCanTilt] = useState<boolean>(false);
  const [color, setColor] = useState<string>('');
  const [hazard, setHazard] = useState<CargoItem['hazardClass']>('none');
  const [reference, setReference] = useState<string>('');

  // Auto-allocate color when cargo list changes or on load
  useEffect(() => {
    if (!editingItemId) {
      // Auto-assign next color from palette based on length
      const autoColor = COLOR_PALETTE[cargoItems.length % COLOR_PALETTE.length];
      setColor(autoColor);
    }
  }, [cargoItems.length, editingItemId]);

  // Convert and add / update the cargo item
  const addCargoItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim()) return;

    // Convert input values to standard metric (cm, kg) if entered in Imperial
    let metricLength = Number(length);
    let metricWidth = Number(width);
    let metricHeight = Number(height);
    let metricWeight = Number(weight);

    if (unit === 'imperial') {
      metricLength = Math.round(Number(length) * 2.54);
      metricWidth = Math.round(Number(width) * 2.54);
      metricHeight = Math.round(Number(height) * 2.54);
      metricWeight = Number(weight) * 0.45359237;
    }

    // Allocate color automatically if none is actively set
    const itemColor = color || COLOR_PALETTE[cargoItems.length % COLOR_PALETTE.length];

    if (editingItemId) {
      // Update existing item
      const updatedItems = cargoItems.map((item) => {
        if (item.id === editingItemId) {
          return {
            ...item,
            description: desc,
            quantity: Number(qty),
            length: metricLength,
            width: metricWidth,
            height: metricHeight,
            weight: metricWeight,
            color: itemColor,
            isStackable,
            canTilt,
            hazardClass: hazard,
            reference: reference.trim() || undefined,
          };
        }
        return item;
      });
      setCargoItems(updatedItems);
      setEditingItemId(null);
    } else {
      // Add brand new item
      const newItem: CargoItem = {
        id: `item-${Date.now()}`,
        description: desc,
        quantity: Number(qty),
        length: metricLength,
        width: metricWidth,
        height: metricHeight,
        weight: metricWeight,
        color: itemColor,
        isStackable,
        canTilt,
        hazardClass: hazard,
        reference: reference.trim() || undefined,
      };
      setCargoItems([...cargoItems, newItem]);
    }

    // Reset fields to defaults
    setDesc('');
    setQty(5);
    setLength(40);
    setWidth(30);
    setHeight(30);
    setWeight(12);
    setIsStackable(true);
    setCanTilt(false);
    setHazard('none');
    setReference('');
    
    // Pick next auto color
    const nextAutoColor = COLOR_PALETTE[(cargoItems.length + 1) % COLOR_PALETTE.length];
    setColor(nextAutoColor);
  };

  // Populate form with item details to edit
  const startEdit = (item: CargoItem) => {
    setEditingItemId(item.id);
    setDesc(item.description);
    setQty(item.quantity);
    setIsStackable(item.isStackable);
    setCanTilt(item.canTilt);
    setColor(item.color);
    setHazard(item.hazardClass || 'none');
    setReference(item.reference || '');

    // Convert stored metric values to UI unit values for the input fields
    if (unit === 'imperial') {
      setLength(Math.round(item.length / 2.54));
      setWidth(Math.round(item.width / 2.54));
      setHeight(Math.round(item.height / 2.54));
      setWeight(Math.round(item.weight * 2.20462262 * 10) / 10);
    } else {
      setLength(item.length);
      setWidth(item.width);
      setHeight(item.height);
      setWeight(item.weight);
    }
  };

  // Cancel active edit
  const cancelEdit = () => {
    setEditingItemId(null);
    setDesc('');
    setQty(5);
    setLength(40);
    setWidth(30);
    setHeight(30);
    setWeight(12);
    setIsStackable(true);
    setCanTilt(false);
    setHazard('none');
    setReference('');
  };

  const deleteItem = (id: string) => {
    if (editingItemId === id) {
      cancelEdit();
    }
    setCargoItems(cargoItems.filter((it) => it.id !== id));
  };

  return (
    <div id="cargo-manifest-panel" className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5 shadow-sm h-full text-slate-700">
      {/* Manifest Header */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-cyan-600" />
          Cargo Manifest Builder
        </h2>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Insert physical specifications of actual cargo items loaded on the system.
        </p>
      </div>

      <div className="w-full h-px bg-slate-100"></div>

      {/* Custom Cargo Item Add / Edit Form */}
      <form onSubmit={addCargoItem} className="flex flex-col gap-4">
        {editingItemId && (
          <div className="bg-cyan-50 border border-cyan-200 px-3 py-1.5 rounded flex items-center justify-between">
            <span className="text-[11px] font-bold text-cyan-700 font-mono uppercase">EDITING MANIFEST LINE</span>
            <button
              type="button"
              onClick={cancelEdit}
              className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              title="Cancel Edit"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Description / Label</label>
          <input
            type="text"
            required
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="e.g., Medical Insulin Kits, General Courier Box"
            className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm rounded px-3 py-2 focus:outline-none transition font-medium placeholder-slate-400"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Length ({unit === 'metric' ? 'cm' : 'in'})</label>
            <input
              type="number"
              min="1"
              required
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm font-mono text-center focus:outline-none rounded py-2"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Width ({unit === 'metric' ? 'cm' : 'in'})</label>
            <input
              type="number"
              min="1"
              required
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm font-mono text-center focus:outline-none rounded py-2"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Height ({unit === 'metric' ? 'cm' : 'in'})</label>
            <input
              type="number"
              min="1"
              required
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm font-mono text-center focus:outline-none rounded py-2"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Weight ({unit === 'metric' ? 'kg' : 'lbs'})</label>
            <input
              type="number"
              min="0.1"
              step="any"
              required
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm font-mono text-center focus:outline-none rounded py-2"
            />
          </div>
        </div>

        {/* Reference & Quantity / Hazard Class */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Client Ref / AWB #</label>
              <span className="text-[9px] text-slate-450 font-mono">Optional</span>
            </div>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g., AWB-993-219"
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm rounded px-3 py-2 focus:outline-none font-mono placeholder-slate-400"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Quantity (Pcs)</label>
            <input
              type="number"
              min="1"
              max="150"
              required
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm font-mono text-center focus:outline-none rounded py-2"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Hazard Class / Label</label>
            <select
              value={hazard}
              onChange={(e) => setHazard(e.target.value)}
              className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-sm rounded px-3 py-2 cursor-pointer focus:outline-none font-medium"
            >
              <option value="none" className="bg-white text-slate-800">General Cargo</option>
              <option value="IATA-Class1" className="bg-white text-slate-800">💥 IATA Class 1 - Explosives</option>
              <option value="IATA-Class2.1" className="bg-white text-slate-800">🔥 IATA Class 2.1 - Flammable Gas</option>
              <option value="IATA-Class2.2" className="bg-white text-slate-800">🎈 IATA Class 2.2 - Non-Flammable Gas</option>
              <option value="IATA-Class2.3" className="bg-white text-slate-800">💀 IATA Class 2.3 - Toxic Gas</option>
              <option value="IATA-Class3" className="bg-white text-slate-800">⛽ IATA Class 3 - Flammable Liquids</option>
              <option value="IATA-Class4.1" className="bg-white text-slate-800">🧱 IATA Class 4.1 - Flammable Solids</option>
              <option value="IATA-Class4.2" className="bg-white text-slate-800">⚡ IATA Class 4.2 - Spontaneously Combustible</option>
              <option value="IATA-Class4.3" className="bg-white text-slate-800">💦 IATA Class 4.3 - Dangerous When Wet</option>
              <option value="IATA-Class5.1" className="bg-white text-slate-800">🧪 IATA Class 5.1 - Oxidizing Substances</option>
              <option value="IATA-Class5.2" className="bg-white text-slate-800">🧬 IATA Class 5.2 - Organic Peroxides</option>
              <option value="IATA-Class6.1" className="bg-white text-slate-800">☣️ IATA Class 6.1 - Toxic Substances</option>
              <option value="IATA-Class6.2" className="bg-white text-slate-800">🦠 IATA Class 6.2 - Infectious Substances</option>
              <option value="IATA-Class7" className="bg-white text-slate-800">☢️ IATA Class 7 - Radioactive Material</option>
              <option value="IATA-Class8" className="bg-white text-slate-800">🧪 IATA Class 8 - Corrosives</option>
              <option value="IATA-Class9" className="bg-white text-slate-800">🔋 IATA Class 9 - Misc DG (Lithium/Dry Ice)</option>
              <option value="Perishable" className="bg-white text-slate-800">❄️ IATA PER - Perishable Cargo</option>
              <option value="Fragile" className="bg-white text-slate-800">💎 IATA PIL - Fragile Cargo</option>
              <option value="Live-Animals" className="bg-white text-slate-800">🐾 IATA AVI - Live Animals</option>
              <option value="Heavy-Cargo" className="bg-white text-slate-800">⚙️ HEAVY - Heavy Cargo</option>
            </select>
          </div>
        </div>

        {/* Stackable, Tiltable Checkboxes */}
        <div className="flex flex-col sm:flex-row gap-4 sm:items-center mt-1">
          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 select-none font-medium">
            <input
              type="checkbox"
              checked={isStackable}
              onChange={(e) => setIsStackable(e.target.checked)}
              className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 border-slate-300 bg-white accent-cyan-600 cursor-pointer"
            />
            Can Stack (Other boxes on top)
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 select-none font-medium">
            <input
              type="checkbox"
              checked={canTilt}
              onChange={(e) => setCanTilt(e.target.checked)}
              className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 border-slate-300 bg-white accent-cyan-600 cursor-pointer"
            />
            Can Tilt on Side
          </label>
        </div>

        {/* Automatic Color Indicator / Quick Highlight Modifier */}
        <div className="flex items-center gap-2.5 mt-1 bg-slate-50 p-2.5 rounded border border-slate-200">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Coloring Mode</span>
            <span className="text-[10px] text-slate-400">Allocated automatically to keep pallets readable.</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: color || '#CCCCCC' }}></span>
            <span className="text-xs font-semibold text-slate-600 font-mono uppercase">{color}</span>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-lg text-xs uppercase tracking-widest transition-all mt-2 shadow-[0_4px_12px_rgba(6,182,212,0.15)] hover:shadow-[0_4px_16px_rgba(6,182,212,0.25)] flex items-center justify-center gap-2 cursor-pointer"
        >
          {editingItemId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {editingItemId ? 'Update Manifest Line' : 'Add to Cargo Manifest'}
        </button>
      </form>

      {/* Manifest Lines List */}
      <div className="flex-1 flex flex-col gap-2 border-t border-slate-100 pt-4 min-h-[220px]">
        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
          <ListOrdered className="w-4 h-4 text-cyan-600" />
          Active Shipment Items ({cargoItems.length})
        </label>
        
        {cargoItems.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 border-dashed rounded-lg p-6 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
            <ClipboardList className="w-8 h-8 text-slate-300" />
            <span>Manifest is empty. Add custom cargo or load an instant preset profile.</span>
          </div>
        ) : (
          <div className="overflow-y-auto max-h-[240px] scrollbar-thin pr-1 flex flex-col gap-2">
            {cargoItems.map((item) => {
              // Convert stored metric values to UI units on-the-fly for display
              const displayL = unit === 'metric' ? item.length : Math.round(item.length / 2.54);
              const displayW = unit === 'metric' ? item.width : Math.round(item.width / 2.54);
              const displayH = unit === 'metric' ? item.height : Math.round(item.height / 2.54);
              const displayWt = unit === 'metric' ? item.weight : Math.round(item.weight * 2.20462262 * 10) / 10;

              const isEditingThis = editingItemId === item.id;

              return (
                <div
                  key={item.id}
                  className={`border p-3 rounded flex items-center justify-between gap-3 text-xs border-l-4 transition-all ${
                    isEditingThis 
                      ? 'bg-cyan-50 border-cyan-400 shadow-sm text-slate-800 font-medium' 
                      : 'bg-slate-50/60 border-slate-100 hover:border-slate-200 hover:bg-slate-100/60 text-slate-600'
                  }`}
                  style={{ borderLeftColor: item.color }}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5 className="font-bold text-slate-800 truncate">{item.description}</h5>
                        {item.reference && (
                          <span className="text-[9px] font-bold text-cyan-700 bg-cyan-50 border border-cyan-200/60 px-1 py-0.2 rounded font-mono uppercase">
                            {item.reference}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {item.quantity} pcs | {displayL}x{displayW}x{displayH} {unit === 'metric' ? 'cm' : 'in'} | {displayWt} {unit === 'metric' ? 'kg' : 'lbs'}
                      </p>
                      {item.hazardClass && item.hazardClass !== 'none' && (
                        <span className="inline-block mt-1 text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded uppercase font-mono">
                          {getHazardLabel(item.hazardClass)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className={`p-1.5 rounded transition cursor-pointer ${
                        isEditingThis 
                          ? 'text-cyan-600 bg-cyan-50 border border-cyan-200' 
                          : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                      }`}
                      title="Edit specifications"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition cursor-pointer"
                      title="Delete cargo item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Special Loadmaster Notes Section */}
      <div className="mt-2 pt-4 border-t border-slate-100 flex flex-col gap-2">
        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest font-mono flex items-center gap-1.5">
          <span className="text-cyan-600 font-bold">✍️</span> Loadmaster Notes & Advisories
        </label>
        <textarea
          value={loadmasterNotes}
          onChange={(e) => setLoadmasterNotes(e.target.value)}
          placeholder="Type custom instructions or warnings for this cargo manifest (e.g., 'Do not double stack servers. Keep perishable items near ventilation. Spacing verified.')."
          rows={3}
          className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-cyan-500 text-slate-800 text-xs rounded-lg px-3 py-2.5 focus:outline-none transition leading-relaxed resize-none font-medium placeholder-slate-400"
        />
      </div>
    </div>
  );
}
