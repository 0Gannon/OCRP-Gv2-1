import React, { useState } from 'react';
import { 
  X, 
  Building2, 
  DollarSign, 
  TrendingUp, 
  Sparkles, 
  CheckCircle2, 
  MapPin, 
  Bed, 
  Anchor, 
  Waves, 
  Dog, 
  Phone, 
  Send,
  ShieldCheck
} from 'lucide-react';
import { PropertyLocation } from '../../types';

interface RentalAppraisalModalProps {
  onClose: () => void;
}

export const RentalAppraisalModal: React.FC<RentalAppraisalModalProps> = ({ onClose }) => {
  const [address, setAddress] = useState('7804 Coastal Highway');
  const [locationType, setLocationType] = useState<PropertyLocation>('Midtown Oceanfront (28th - 90th St)');
  const [bedrooms, setBedrooms] = useState(3);
  const [hasPool, setHasPool] = useState(true);
  const [hasBoatSlip, setHasBoatSlip] = useState(false);
  const [hasElevator, setHasElevator] = useState(true);
  const [isOceanfront, setIsOceanfront] = useState(true);
  const [isPetFriendly, setIsPetFriendly] = useState(false);

  // Contact form
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Calculate realistic Ocean City revenue projections
  let baseGross = bedrooms * 18500;
  if (isOceanfront) baseGross += 22000;
  if (hasBoatSlip) baseGross += 18000;
  if (hasPool) baseGross += 5500;
  if (isPetFriendly) baseGross += 4000;

  const lowEstimate = Math.round(baseGross * 0.9);
  const highEstimate = Math.round(baseGross * 1.15);
  const peakNightlyRate = Math.round((baseGross / 365) * 2.8);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-900 px-6 py-6 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg font-['Outfit']">Ocean City Host Revenue Appraisal</h3>
              <p className="text-xs text-slate-400">
                Estimate your short-term rental revenue potential with OC Rental Pro
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        {!isSubmitted ? (
          <div className="p-6 sm:p-8 space-y-6">
            
            {/* Input Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Ocean City Street Address / Unit #
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. 7804 Coastal Highway Unit 402"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Location Zone
                </label>
                <select
                  value={locationType}
                  onChange={(e) => setLocationType(e.target.value as PropertyLocation)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="Boardwalk & Inlet (1st - 27th St)">Boardwalk & Inlet (1st - 27th St)</option>
                  <option value="Midtown Oceanfront (28th - 90th St)">Midtown Oceanfront (28th - 90th St)</option>
                  <option value="North OC & High-Rises (91st - 146th St)">North OC & High-Rises (91st - 146th St)</option>
                  <option value="Bayside Waterfront & Boat Slips">Bayside Waterfront & Boat Slips</option>
                  <option value="West Ocean City & Harborside">West Ocean City & Harborside</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Bedrooms Count
                </label>
                <select
                  value={bedrooms}
                  onChange={(e) => setBedrooms(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6].map(b => (
                    <option key={b} value={b}>{b} {b === 1 ? 'Bedroom' : 'Bedrooms'}</option>
                  ))}
                </select>
              </div>

              {/* Property Feature Checkboxes */}
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Key Amenities
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isOceanfront}
                      onChange={(e) => setIsOceanfront(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>Direct Oceanfront</span>
                  </label>

                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasBoatSlip}
                      onChange={(e) => setHasBoatSlip(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>Boat Slip / Canal</span>
                  </label>

                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasPool}
                      onChange={(e) => setHasPool(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>Swimming Pool</span>
                  </label>

                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPetFriendly}
                      onChange={(e) => setIsPetFriendly(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>Pet Friendly</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Instant Appraisal Estimate Card */}
            <div className="bg-sky-950 text-white p-6 rounded-2xl shadow-lg border border-sky-900">
              <span className="text-xs uppercase font-bold text-teal-400 tracking-wider flex items-center space-x-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Estimated Annual Revenue Potential</span>
              </span>

              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between mt-3 gap-2">
                <div>
                  <span className="text-4xl font-black text-white font-['Outfit']">
                    ${lowEstimate.toLocaleString()} – ${highEstimate.toLocaleString()}
                  </span>
                  <span className="text-slate-400 text-xs ml-2">/ year</span>
                </div>
                <div className="text-right">
                  <span className="text-teal-300 font-bold text-sm font-mono">${peakNightlyRate} / night</span>
                  <p className="text-[10px] text-slate-400">Peak July/August ADR</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-700/80 text-center text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Summer Occupancy</span>
                  <span className="font-bold text-white text-sm">92% – 98%</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Commission Rate</span>
                  <span className="font-bold text-teal-400 text-sm">Only 15%</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Owner Dates</span>
                  <span className="font-bold text-white text-sm">Unlimited & Free</span>
                </div>
              </div>
            </div>

            {/* Submission Form for Property Onboarding */}
            <form onSubmit={handleSubmit} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Request On-Site Walkthrough & Host Pro-Forma
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Your Full Name"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  className="px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  className="px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl shadow transition cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <Send className="w-4 h-4 text-slate-950" />
                <span>Submit Property For Onboarding Review</span>
              </button>
            </form>

          </div>
        ) : (
          <div className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 font-['Outfit']">
              Thank You, {ownerName || 'Host'}!
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Our local Ocean City onboarding director will review {address} and email you your custom comparative market analysis (CMA) within 24 hours.
            </p>
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
