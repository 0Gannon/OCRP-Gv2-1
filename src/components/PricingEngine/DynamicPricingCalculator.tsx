import React, { useState } from 'react';
import { 
  TrendingUp, 
  DollarSign, 
  Calendar, 
  Sparkles, 
  Percent, 
  ArrowUpRight, 
  Sun, 
  Award, 
  Zap, 
  BarChart2, 
  CheckCircle,
  Sliders,
  Info
} from 'lucide-react';
import { Property, SeasonPricingFactor } from '../../types';
import { OCEAN_CITY_SEASONS } from '../../data/mockData';
import { generateDynamicPricingAdvice } from '../../services/aiService';

interface DynamicPricingCalculatorProps {
  properties: Property[];
}

export const DynamicPricingCalculator: React.FC<DynamicPricingCalculatorProps> = ({
  properties
}) => {
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(properties[0]?.id || '');
  const [baseRate, setBaseRate] = useState<number>(properties[0]?.basePrice || 220);
  const [selectedMonth, setSelectedMonth] = useState<number>(6); // July (0-indexed 6)
  const [isWeekend, setIsWeekend] = useState<boolean>(true);
  const [isMajorEvent, setIsMajorEvent] = useState<boolean>(true); // White Marlin Open / 4th July
  const [competitorOccupancy, setCompetitorOccupancy] = useState<number>(88);
  const [minNights, setMinNights] = useState<number>(4);

  const selectedProperty = properties.find(p => p.id === selectedPropertyId) || properties[0];

  const handlePropertyChange = (propId: string) => {
    setSelectedPropertyId(propId);
    const prop = properties.find(p => p.id === propId);
    if (prop) {
      setBaseRate(prop.basePrice);
    }
  };

  // Run dynamic pricing algorithm
  const pricingAdvice = generateDynamicPricingAdvice(
    baseRate,
    selectedMonth,
    isWeekend,
    isMajorEvent,
    competitorOccupancy
  );

  // Calculate annual projections: Fixed vs Dynamic
  const annualFixedRev = baseRate * 365 * 0.55; // 55% flat occupancy
  const annualDynamicRev = (baseRate * 1.34) * 365 * 0.72; // 72% smart occupancy at dynamic rate
  const annualLift = Math.round(annualDynamicRev - annualFixedRev);
  const annualLiftPct = Math.round(((annualDynamicRev - annualFixedRev) / annualFixedRev) * 100);

  const monthNames = [
    'January (Off-Season)',
    'February (Valentine & Quiet)',
    'March (St. Patrick Parade)',
    'April (Springfest & Easter)',
    'May (Cruisin\' OC & Memorial Day)',
    'June (School Dismissal & Summer)',
    'July (4th of July Peak)',
    'August (White Marlin Open)',
    'September (Sunfest & Warm Water)',
    'October (Endless Summer Cruisin\')',
    'November (Winterfest of Lights)',
    'December (Holiday Lights)'
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
              Revenue Maximizer
            </span>
            <span className="text-xs text-slate-400">• Ocean City Algorithmic Yield Management</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-['Outfit'] mt-1">
            Dynamic Seasonal Pricing Engine
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Automatically adjust rates in real-time based on Ocean City events (White Marlin Open, Sunfest), weather, weekday vs weekend, and neighborhood occupancy compression.
          </p>
        </div>

        <div className="flex items-center space-x-2 bg-emerald-50 px-3.5 py-2 rounded-2xl border border-emerald-200">
          <Zap className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-bold text-emerald-800">
            Avg. +{annualLiftPct}% Annual Revenue Lift vs. Flat Rates
          </span>
        </div>
      </div>

      {/* Main Grid: Controls vs Live Projections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Interactive Simulation Controls */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-5">
            <h3 className="font-bold text-sm text-slate-900 font-['Outfit'] uppercase tracking-wider flex items-center space-x-2">
              <Sliders className="w-4 h-4 text-teal-600" />
              <span>Simulation & Pricing Parameters</span>
            </h3>

            {/* Target Property */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Select Ocean City Property
              </label>
              <select
                value={selectedPropertyId}
                onChange={(e) => handlePropertyChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.neighborhood})
                  </option>
                ))}
              </select>
            </div>

            {/* Base Nightly Rate Slider */}
            <div>
              <div className="flex justify-between items-baseline mb-1">
                <label className="text-xs font-bold text-slate-700">Off-Season Base Rate</label>
                <span className="text-base font-black text-teal-700 font-mono">${baseRate}/night</span>
              </div>
              <input
                type="range"
                min="120"
                max="650"
                step="10"
                value={baseRate}
                onChange={(e) => setBaseRate(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>$120 (Off-season cozy)</span>
                <span>$650 (Luxury beachfront)</span>
              </div>
            </div>

            {/* Month & Season Selector */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Target Ocean City Season / Month
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer"
              >
                {monthNames.map((m, idx) => (
                  <option key={idx} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Weekend Surge & Major Event Toggles */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div 
                onClick={() => setIsWeekend(!isWeekend)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition flex items-center justify-between ${
                  isWeekend ? 'bg-teal-50/80 border-teal-500 text-teal-950' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <span className="text-xs font-bold block">Weekend Surge</span>
                  <span className="text-[10px] text-slate-500">Friday & Saturday (+35%)</span>
                </div>
                <input
                  type="checkbox"
                  checked={isWeekend}
                  onChange={() => {}}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
              </div>

              <div 
                onClick={() => setIsMajorEvent(!isMajorEvent)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition flex items-center justify-between ${
                  isMajorEvent ? 'bg-amber-50/80 border-amber-500 text-amber-950' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <span className="text-xs font-bold block">Major Event Compression</span>
                  <span className="text-[10px] text-slate-500">White Marlin / 4th July (+45%)</span>
                </div>
                <input
                  type="checkbox"
                  checked={isMajorEvent}
                  onChange={() => {}}
                  className="rounded text-amber-600 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Competitor Neighborhood Occupancy */}
            <div>
              <div className="flex justify-between items-baseline mb-1">
                <label className="text-xs font-bold text-slate-700">Market Occupancy Compression</label>
                <span className="text-xs font-bold text-slate-900">{competitorOccupancy}% Booked</span>
              </div>
              <input
                type="range"
                min="40"
                max="98"
                step="2"
                value={competitorOccupancy}
                onChange={(e) => setCompetitorOccupancy(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
              />
              <p className="text-[10px] text-slate-500 mt-1">
                When Ocean City area rentals exceed 80% occupancy, the algorithm increases rates automatically to capture surge premiums.
              </p>
            </div>

            {/* Minimum Stay Rule */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Minimum Length of Stay Rule
              </label>
              <div className="grid grid-cols-4 gap-2 text-xs">
                {[2, 3, 4, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMinNights(n)}
                    className={`py-2 rounded-xl border font-bold transition cursor-pointer ${
                      minNights === n
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {n} Nights {n === 7 ? '(Sat-Sat)' : ''}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Ocean City Key High-Demand Event Windows */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-3">
            <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center space-x-1.5">
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Benchmark Ocean City Demand Peaks</span>
            </h4>
            <div className="space-y-2 text-xs">
              {OCEAN_CITY_SEASONS.slice(0, 3).map((season, idx) => (
                <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 block">{season.name}</span>
                    <span className="text-[11px] text-slate-500">{season.dateRange} • {season.notes}</span>
                  </div>
                  <span className="text-xs font-black text-amber-600 bg-amber-50 px-2 py-1 rounded-md border border-amber-200 shrink-0">
                    {season.demandFactor}x Peak
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Price Output & Revenue Projection */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Main Suggested Rate Card */}
          <div className="bg-sky-950 text-white rounded-3xl p-7 shadow-xl border border-sky-900 relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-teal-400 uppercase tracking-wider flex items-center space-x-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Recommended Nightly Dynamic Rate</span>
              </span>
              <span className="px-2.5 py-0.5 bg-teal-500/20 text-teal-300 text-xs font-bold rounded-full border border-teal-500/30">
                {pricingAdvice.demandLevel} Demand
              </span>
            </div>

            <div className="flex items-baseline space-x-3">
              <span className="text-5xl font-black text-white font-['Outfit']">
                ${pricingAdvice.suggestedRate}
              </span>
              <span className="text-slate-400 text-sm">/ night</span>
              <span className="text-emerald-400 text-xs font-bold bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-500/30">
                +{pricingAdvice.revenueLiftPct}% vs Base
              </span>
            </div>

            {/* Why This Rate Explainer */}
            <div className="mt-5 pt-4 border-t border-slate-700/80 space-y-2">
              <span className="text-[11px] text-slate-400 uppercase tracking-wider block font-semibold">
                Dynamic Pricing Factors Applied:
              </span>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {pricingAdvice.reasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start space-x-2">
                    <CheckCircle className="w-3.5 h-3.5 text-teal-400 shrink-0 mt-0.5" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-700/80 flex items-center justify-between">
              <div className="text-xs text-slate-400">
                <span>Direct Minimum Nights: </span>
                <span className="text-white font-bold">{minNights} nights</span>
              </div>
              <button
                onClick={() => alert(`Dynamic rates of $${pricingAdvice.suggestedRate}/night pushed to Airbnb, VRBO, and Direct Website!`)}
                className="py-2 px-4 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-xs rounded-xl shadow transition cursor-pointer"
              >
                Apply to All Channels
              </button>
            </div>
          </div>

          {/* Annual Revenue Lift Comparison Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 font-['Outfit'] uppercase tracking-wider flex items-center space-x-2">
              <TrendingUp className="w-4 h-4 text-teal-600" />
              <span>Projected Annual Revenue Comparison</span>
            </h3>

            <div className="grid grid-cols-2 gap-4 pt-2">
              
              {/* Flat Pricing */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 font-medium block">Standard Flat Rate</span>
                <span className="text-2xl font-black text-slate-700 font-['Outfit'] block mt-1">
                  ${Math.round(annualFixedRev).toLocaleString()}
                </span>
                <p className="text-[11px] text-slate-400 mt-1">55% annual occupancy • Static seasonal rates</p>
              </div>

              {/* Dynamic Pricing */}
              <div className="p-4 rounded-2xl bg-teal-50 border border-teal-300 shadow-sm relative">
                <span className="text-xs text-teal-800 font-bold block">OC Rental Pro Dynamic</span>
                <span className="text-2xl font-black text-teal-950 font-['Outfit'] block mt-1">
                  ${Math.round(annualDynamicRev).toLocaleString()}
                </span>
                <p className="text-[11px] text-teal-700 font-semibold mt-1">72% occupancy • Real-time event yield</p>
                <div className="absolute -top-2.5 right-3 bg-teal-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                  BEST REVENUE
                </div>
              </div>

            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-emerald-950">
              <div>
                <span className="text-xs font-bold block">Estimated Host Profit Boost:</span>
                <span className="text-xl font-black font-['Outfit'] text-emerald-900">
                  +${annualLift.toLocaleString()} / year
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs">
                +{annualLiftPct}% Lift
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              * Based on Ocean City historical STR data across Midtown, Downtown Boardwalk, and Bayside listings. Automated price adjustments prevent leaving money on the table during high-demand events like the White Marlin Open and Sunfest.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};
