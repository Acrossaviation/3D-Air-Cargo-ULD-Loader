import React, { useState, useEffect } from 'react';
import { UldType, PlacedBox, CargoItem } from '../types';
import { Sparkles, Brain, AlertTriangle, CheckCircle2, FileText, Printer, HelpCircle } from 'lucide-react';

interface AIAdvisorProps {
  uld: UldType;
  cargo: CargoItem[];
  result: {
    placedBoxes: PlacedBox[];
    unplacedBoxes: { cargoItemId: string; description: string; count: number; reason: string }[];
    totalPlacedWeightKg: number;
    totalPlacedVolumeCbm: number;
    volumeUtilizationPercent: number;
    weightUtilizationPercent: number;
    centerOfGravity: { x: number; y: number; z: number; stabilityScore: string };
  };
  onDownloadManifest?: () => void;
}

interface AnalysisReport {
  summary: string;
  safetyChecklist: string[];
  loadingCrewSuggestions: string;
  lashingAdvice: string;
  dgHandling: string;
  optimizationTips: string;
}

export default function AIAdvisor({ uld, cargo, result, onDownloadManifest }: AIAdvisorProps) {
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Automatically trigger the audit report whenever cargo, uld, or result changes, debounced by 800ms
  useEffect(() => {
    // Only auto-trigger if we have cargo items to pack
    if (cargo.length === 0) {
      setReport(null);
      return;
    }

    const timer = setTimeout(() => {
      fetchAnalysis();
    }, 800);

    return () => clearTimeout(timer);
  }, [uld, cargo, result]);

  const fetchAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/loadmaster/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uld, result, cargo }),
      });

      if (!response.ok) {
        throw new Error('Server returned an error when generating loadmaster report.');
      }

      const data = await response.json();
      setReport(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to complete loadmaster analysis.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="ai-advisor-panel" className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5 shadow-sm h-full text-slate-700">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="p-1.5 bg-cyan-50 rounded border border-cyan-200">
            <Brain className="w-4 h-4 text-cyan-600" />
          </span>
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1">
            Loadmaster Dispatch Audit
          </h2>
        </div>
        <p className="text-[11px] text-slate-500 mt-1">
          Evaluate weight density distributions, lashing strap safety constraints, and dangerous goods separation codes.
        </p>
      </div>

      {/* Action Button */}
      {!report && !loading && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 text-center flex flex-col items-center gap-3">
          <Brain className="w-10 h-10 text-cyan-600 animate-pulse" />
          <div className="text-xs text-slate-600 font-medium">
            Generate a detailed structural loadmaster weight audit, rigging lashing recommendations, and safety checklist.
          </div>
          <button
            type="button"
            onClick={fetchAnalysis}
            className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg uppercase tracking-wider transition shadow-[0_4px_10px_rgba(6,182,212,0.15)] hover:shadow-[0_4px_12px_rgba(6,182,212,0.25)] cursor-pointer flex items-center justify-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Analyze Load Plan
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-8 text-center flex flex-col items-center gap-4">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-t-cyan-600 rounded-full animate-spin"></div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">Evaluating Loading Parameters</span>
            <span className="text-[10px] text-slate-450 font-mono">Analyzing structural weight distribution...</span>
          </div>
        </div>
      )}

      {/* Report Content */}
      {report && !loading && (
        <div className="flex flex-col gap-4 overflow-y-auto max-h-[850px] pr-1 scrollbar-thin">
          
          {/* Print Shortcut Banner */}
          <button
            type="button"
            onClick={onDownloadManifest || handlePrint}
            className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-700 rounded text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-white" />
            Export Cargo Manifest
          </button>

          {/* Clearance Summary Block */}
          <div className="bg-cyan-50/70 border border-cyan-100 p-3 rounded-lg flex flex-col gap-1 text-xs">
            <span className="text-[10px] font-bold text-cyan-700 font-mono uppercase">DISPATCH SUMMARY</span>
            <p className="text-slate-700 leading-relaxed font-medium">{report.summary}</p>
          </div>

          {/* Stability Section -> Replaced with Weight Distribution Guidance */}
          <div className="flex flex-col gap-1.5 text-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Weight Distribution & Loader Advice</span>
            <div className="bg-slate-50/65 border border-slate-200/60 p-3 rounded-lg text-slate-700 leading-relaxed font-medium">
              {report.loadingCrewSuggestions}
            </div>
          </div>

          {/* Dangerous Goods Handling */}
          <div className="flex flex-col gap-1.5 text-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Special Hazard Handling (DG)</span>
            <div className="bg-slate-50/65 border border-slate-200/60 p-3 rounded-lg text-slate-700 leading-relaxed font-medium">
              {report.dgHandling}
            </div>
          </div>

          {/* Rigging and Lashing */}
          <div className="flex flex-col gap-1.5 text-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Lashing & Tie-down Advisories</span>
            <div className="bg-slate-50/65 border border-slate-200/60 p-3 rounded-lg text-slate-700 leading-relaxed">
              {report.lashingAdvice}
            </div>
          </div>

          {/* Checklist */}
          <div className="flex flex-col gap-1.5 text-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Operations Checklist</span>
            <div className="flex flex-col gap-2">
              {report.safetyChecklist.map((item, index) => (
                <div key={index} className="flex items-start gap-2.5 bg-slate-50/65 p-2.5 rounded border border-slate-200/60">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-slate-700 leading-tight">{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Optimization Suggestion */}
          <div className="flex flex-col gap-1.5 text-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Optimizations</span>
            <div className="bg-slate-50/65 border border-slate-200/60 p-3 rounded-lg text-slate-600 leading-relaxed italic">
              {report.optimizationTips}
            </div>
          </div>

          <button
            type="button"
            onClick={fetchAnalysis}
            className="w-full py-2 border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100 rounded text-[11px] font-bold uppercase tracking-wider transition cursor-pointer"
          >
            Re-run Analysis
          </button>
        </div>
      )}

      {/* Error Display */}
      {error && !loading && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-lg flex flex-col gap-2 text-xs">
          <div className="flex items-center gap-2 text-red-650 font-bold">
            <AlertTriangle className="w-4 h-4" />
            <span>Analysis Error</span>
          </div>
          <p className="text-red-750 font-mono text-[10px] leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={fetchAnalysis}
            className="mt-1 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 border border-red-200 rounded font-bold uppercase text-[10px] tracking-wider transition cursor-pointer"
          >
            Retry Audit Call
          </button>
        </div>
      )}
    </div>
  );
}
