import React from 'react';
import { 
  Search, 
  Calendar, 
  Users, 
  MapPin, 
  CheckCircle2, 
  Sparkles, 
  Anchor, 
  Dog, 
  Waves,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import { PropertyLocation } from '../../types';

interface SearchHeroProps {
  locationFilter: PropertyLocation;
  setLocationFilter: (loc: PropertyLocation) => void;
  checkInDate: string;
  setCheckInDate: (date: string) => void;
  checkOutDate: string;
  setCheckOutDate: (date: string) => void;
  guestsCount: number;
  setGuestsCount: (count: number) => void;
  selectedAmenities: string[];
  toggleAmenity: (amenity: string) => void;
  onSearchSubmit: () => void;
}

export const SearchHero: React.FC<SearchHeroProps> = ({
  locationFilter,
  setLocationFilter,
  checkInDate,
  setCheckInDate,
  checkOutDate,
  setCheckOutDate,
  guestsCount,
  setGuestsCount,
  selectedAmenities,
  toggleAmenity,
  onSearchSubmit
}) => {
  const quickFilters = [
    { label: 'Direct Oceanfront', icon: Waves },
    { label: 'Pet Friendly', icon: Dog },
    { label: 'Private Boat Slip', icon: Anchor },
    { label: 'Heated Outdoor Pool', icon: Sparkles },
    { label: 'Elevator Building', icon: CheckCircle2 }
  ];

  return (
    <div className="relative bg-sky-50/60 text-slate-800 overflow-hidden pb-12 pt-8 sm:pt-12 border-b border-sky-100">
      {/* Background Coastal Wave Accent */}
      <div 
        className="absolute inset-0 opacity-15 bg-cover bg-center pointer-events-none"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2000&q=80')`
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-white border border-sky-200 text-sky-900 text-xs font-semibold mb-4 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#cf7166]" />
            <span>Ocean City, MD Premier Direct Vacation Rentals</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-sky-950 font-['Outfit'] leading-tight">
            Experience Ocean City <br className="hidden sm:inline" />
            <span className="text-[#cf7166]">
              Without the Booking Fees.
            </span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 font-normal">
            Hand-curated oceanfront penthouses, historic boardwalk condos, and bayside villas with boat slips. 
            Enjoy keyless 24/7 check-in, pristine hotel-grade linens, and 24/7 local dispatch along Coastal Highway.
          </p>
        </div>

        {/* Search Engine Bar */}
        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 shadow-xl shadow-sky-900/5 border border-sky-100 max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center">
            
            {/* Location Selector */}
            <div className="md:col-span-4 bg-sky-50/70 p-3 rounded-xl border border-sky-200/80 hover:border-sky-300 transition">
              <label className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center space-x-1 mb-1">
                <MapPin className="w-3.5 h-3.5 text-sky-700" />
                <span>Ocean City Location</span>
              </label>
              <div className="relative">
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value as PropertyLocation)}
                  className="w-full bg-transparent text-sky-950 font-semibold text-sm appearance-none focus:outline-none cursor-pointer pr-6"
                >
                  <option value="All Ocean City">All Ocean City, MD</option>
                  <option value="Boardwalk & Inlet (1st - 27th St)">Boardwalk & Inlet (1st - 27th St)</option>
                  <option value="Midtown Oceanfront (28th - 90th St)">Midtown Oceanfront (28th - 90th St)</option>
                  <option value="North OC & High-Rises (91st - 146th St)">North OC & High-Rises (91st - 146th St)</option>
                  <option value="Bayside Waterfront & Boat Slips">Bayside Waterfront & Boat Slips</option>
                  <option value="West Ocean City & Harborside">West Ocean City & Harborside</option>
                </select>
                <ChevronDown className="w-4 h-4 text-sky-600 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Check-In / Check-Out Dates */}
            <div className="md:col-span-4 grid grid-cols-2 gap-2 bg-sky-50/70 p-3 rounded-xl border border-sky-200/80 hover:border-sky-300 transition">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center space-x-1 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-sky-700" />
                  <span>Check In</span>
                </label>
                <input
                  type="date"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="w-full bg-transparent text-sky-950 text-xs sm:text-sm font-semibold focus:outline-none cursor-pointer"
                />
              </div>
              <div className="border-l border-sky-200 pl-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center space-x-1 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-sky-700" />
                  <span>Check Out</span>
                </label>
                <input
                  type="date"
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  className="w-full bg-transparent text-sky-950 text-xs sm:text-sm font-semibold focus:outline-none cursor-pointer"
                />
              </div>
            </div>

            {/* Guests Counter */}
            <div className="md:col-span-2 bg-sky-50/70 p-3 rounded-xl border border-sky-200/80 hover:border-sky-300 transition">
              <label className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center space-x-1 mb-1">
                <Users className="w-3.5 h-3.5 text-sky-700" />
                <span>Guests</span>
              </label>
              <select
                value={guestsCount}
                onChange={(e) => setGuestsCount(Number(e.target.value))}
                className="w-full bg-transparent text-sky-950 font-semibold text-sm appearance-none focus:outline-none cursor-pointer"
              >
                {[2, 4, 6, 8, 10, 12, 14].map((n) => (
                  <option key={n} value={n}>
                    {n} Guests
                  </option>
                ))}
              </select>
            </div>

            {/* Search Button */}
            <div className="md:col-span-2">
              <button
                onClick={onSearchSubmit}
                className="w-full h-full py-3.5 px-4 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold rounded-xl shadow-sm flex items-center justify-center space-x-2 transition cursor-pointer"
              >
                <Search className="w-4 h-4 text-white" />
                <span>Search</span>
              </button>
            </div>

          </div>

          {/* Quick Filters */}
          <div className="mt-4 pt-4 border-t border-sky-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-xs text-sky-800 font-semibold mr-1">Must-Haves:</span>
              {quickFilters.map((q) => {
                const Icon = q.icon;
                const isSelected = selectedAmenities.includes(q.label);
                return (
                  <button
                    key={q.label}
                    onClick={() => toggleAmenity(q.label)}
                    className={`text-xs px-3 py-1.5 rounded-lg border font-semibold flex items-center space-x-1.5 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#cf7166] text-white border-[#cf7166] shadow-xs'
                        : 'bg-sky-50/80 text-sky-900 border-sky-200 hover:bg-sky-100/90'
                    }`}
                  >
                    <Icon className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-sky-600'}`} />
                    <span>{q.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center space-x-2 text-xs text-sky-900 font-semibold bg-sky-50 px-3 py-1 rounded-full border border-sky-200">
              <ShieldCheck className="w-3.5 h-3.5 text-[#cf7166]" />
              <span>Direct Best Rate Guarantee • No 14% Airbnb Markup</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
