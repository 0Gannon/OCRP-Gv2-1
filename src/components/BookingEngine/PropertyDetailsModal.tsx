import React, { useState } from 'react';
import { 
  X, 
  Star, 
  MapPin, 
  Bed, 
  Bath, 
  Users, 
  Car, 
  ShieldCheck, 
  Check, 
  Calendar, 
  Plus, 
  CreditCard, 
  Waves, 
  Info,
  Clock,
  Sparkles,
  Wifi,
  ChevronRight,
  Compass
} from 'lucide-react';
import { Property, BookingAddon, ReviewItem, UserProfile } from '../../types';
import { AVAILABLE_ADDONS } from '../../data/mockData';
import { PropertyReviewsList } from '../Reviews/PropertyReviewsList';

interface PropertyDetailsModalProps {
  property: Property;
  onClose: () => void;
  onProceedToCheckout: (bookingData: {
    property: Property;
    checkInDate: string;
    checkOutDate: string;
    nightsCount: number;
    guestsCount: number;
    nightlyRate: number;
    subtotal: number;
    cleaningFee: number;
    worcesterRoomTax: number;
    mdSalesTax: number;
    serviceFee: number;
    selectedAddons: BookingAddon[];
    addonsCost: number;
    totalAmount: number;
  }) => void;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  onOpenVirtualTour: (property: Property) => void;
  reviews: ReviewItem[];
  currentUser: UserProfile;
  onOpenReviewModal: () => void;
  onOwnerReply: (reviewId: string, replyText: string) => void;
}

export const PropertyDetailsModal: React.FC<PropertyDetailsModalProps> = ({
  property,
  onClose,
  onProceedToCheckout,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  onOpenVirtualTour,
  reviews,
  currentUser,
  onOpenReviewModal,
  onOwnerReply
}) => {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [checkIn, setCheckIn] = useState(initialCheckIn || '2026-07-11');
  const [checkOut, setCheckOut] = useState(initialCheckOut || '2026-07-18');
  const [guests, setGuests] = useState(Math.min(initialGuests, property.maxGuests));
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(['addon-linens']);

  // Calculate nights
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const calculatedNights = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const nights = calculatedNights || 3;

  // Pricing calculations
  const isSummer = start.getMonth() >= 5 && start.getMonth() <= 7;
  const currentNightlyRate = isSummer ? property.summerPrice : property.basePrice;
  const rentalSubtotal = currentNightlyRate * nights;
  const cleaningFee = property.cleaningFee;
  
  // Ocean City Worcester County Room Tax is 5%, MD State Sales Tax is 6%
  const worcesterRoomTax = Math.round(rentalSubtotal * 0.05 * 100) / 100;
  const mdSalesTax = Math.round((rentalSubtotal + cleaningFee) * 0.06 * 100) / 100;
  const serviceFee = 49;

  const selectedAddons = AVAILABLE_ADDONS.filter(a => selectedAddonIds.includes(a.id));
  const addonsCost = selectedAddons.reduce((sum, item) => sum + item.price, 0);

  const totalAmount = Math.round((rentalSubtotal + cleaningFee + worcesterRoomTax + mdSalesTax + serviceFee + addonsCost) * 100) / 100;

  const toggleAddon = (id: string) => {
    if (selectedAddonIds.includes(id)) {
      setSelectedAddonIds(selectedAddonIds.filter(item => item !== id));
    } else {
      setSelectedAddonIds([...selectedAddonIds, id]);
    }
  };

  const handleCheckoutClick = () => {
    onProceedToCheckout({
      property,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      nightsCount: nights,
      guestsCount: guests,
      nightlyRate: currentNightlyRate,
      subtotal: rentalSubtotal,
      cleaningFee,
      worcesterRoomTax,
      mdSalesTax,
      serviceFee,
      selectedAddons,
      addonsCost,
      totalAmount
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        
        {/* Floating Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center transition shadow-lg cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Image Gallery Hero */}
        <div className="relative aspect-[16/9] sm:aspect-[21/9] bg-slate-950 overflow-hidden rounded-t-3xl">
          <img
            src={property.images[activeImageIndex] || property.featuredImage}
            alt={property.title}
            className="w-full h-full object-cover transition-all duration-300"
          />

          {/* Photo Navigation & 3D Walkthrough Trigger */}
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between bg-slate-950/70 backdrop-blur-md p-2 rounded-2xl">
            <div className="flex items-center space-x-2 overflow-x-auto max-w-[55%] py-1">
              {property.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-14 h-10 rounded-lg overflow-hidden border-2 transition shrink-0 cursor-pointer ${
                    activeImageIndex === idx ? 'border-teal-400 scale-105 shadow-md' : 'border-white/50 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`Thumb ${idx}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-2">
              {/* 3D Virtual Walkthrough Action Button */}
              <button
                onClick={() => onOpenVirtualTour(property)}
                className="bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl border border-sky-600 shadow-sm flex items-center space-x-1.5 transition cursor-pointer"
              >
                <Compass className="w-4 h-4 text-white" />
                <span>3D Virtual Walkthrough</span>
              </button>

              <div className="bg-sky-950/90 backdrop-blur-md text-white text-xs font-semibold px-3 py-2 rounded-xl border border-sky-800 hidden sm:block">
                {activeImageIndex + 1} / {property.images.length} Photos
              </div>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Details, Specs & Reviews */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <div className="flex items-center space-x-2 text-xs font-bold text-sky-800 uppercase tracking-wider mb-1">
                <span>{property.location}</span>
                <span>•</span>
                <span className="font-mono text-slate-500">{property.rentalLicense}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-sky-950 font-['Outfit']">
                {property.title}
              </h2>
              <p className="text-slate-600 text-sm mt-1">
                {property.streetAddress} • {property.neighborhood}
              </p>

              <div className="flex items-center space-x-4 mt-3 text-sm">
                <div className="flex items-center space-x-1 font-bold text-sky-950">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span>{property.rating.toFixed(2)}</span>
                  <span className="text-slate-500 font-normal">({property.reviewsCount} reviews)</span>
                </div>
                <span className="text-slate-300">•</span>
                <span className="text-sky-800 font-semibold bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200 text-xs">
                  Instant Confirmation
                </span>
              </div>
            </div>

            {/* Quick Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-sky-50/70 rounded-2xl border border-sky-100 text-xs">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-sky-100 text-sky-700">
                  <Bed className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-sky-950">{property.bedrooms} Bedrooms</p>
                  <p className="text-slate-500 text-[11px]">{property.squareFeet} sq ft</p>
                </div>
              </div>

              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-sky-100 text-sky-700">
                  <Bath className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-sky-950">{property.bathrooms} Baths</p>
                  <p className="text-slate-500 text-[11px]">Walk-in Showers</p>
                </div>
              </div>

              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-sky-100 text-sky-700">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-sky-950">{property.maxGuests} Max Guests</p>
                  <p className="text-slate-500 text-[11px]">Families Welcome</p>
                </div>
              </div>

              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-sky-100 text-sky-700">
                  <Car className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-sky-950">{property.parkingSpaces} Parking Bays</p>
                  <p className="text-slate-500 text-[11px]">Reserved Lot</p>
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2">
                About The Property
              </h4>
              <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">
                {property.description}
              </p>
            </div>

            {/* Sleeping Layout */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
                Sleeping Arrangements
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {property.sleepingArrangements.map((room, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-white shadow-xs">
                    <p className="font-bold text-xs text-slate-900 flex items-center space-x-1.5">
                      <Bed className="w-3.5 h-3.5 text-teal-600" />
                      <span>{room.room}</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-1">{room.beds}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Amenities Checklist */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
                Key Coastal Amenities
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                {property.amenities.map((amenity, idx) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{amenity}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* House Rules & Ocean City Municipal Regulations */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900">
              <h4 className="font-bold flex items-center space-x-1.5 mb-2 text-amber-950">
                <Info className="w-4 h-4 text-amber-600" />
                <span>Ocean City, MD Rental Policies & Code of Conduct</span>
              </h4>
              <ul className="space-y-1.5 list-disc list-inside text-amber-900/90">
                {property.houseRules.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ul>
            </div>

            {/* Guest Reviews Section with Owner Responses */}
            <PropertyReviewsList
              property={property}
              reviews={reviews}
              currentUser={currentUser}
              onOpenReviewModal={onOpenReviewModal}
              onOwnerReply={onOwnerReply}
            />

          </div>

          {/* Right Column: Interactive Booking & Pricing Engine */}
          <div className="lg:col-span-5">
            <div className="sticky top-6 bg-slate-50 p-6 rounded-3xl border border-slate-200/90 shadow-lg space-y-5">
              
              {/* Price Header */}
              <div className="flex items-baseline justify-between pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-baseline space-x-1">
                    <span className="text-3xl font-black text-slate-950 font-['Outfit']">
                      ${currentNightlyRate}
                    </span>
                    <span className="text-slate-500 text-sm">/ night</span>
                  </div>
                  <span className="text-[11px] font-semibold text-teal-700">
                    {isSummer ? 'Peak Summer Season Rate' : 'Standard Coastal Rate'}
                  </span>
                </div>
                <div className="text-right">
                  <div className="flex items-center space-x-1 text-xs font-bold text-slate-900">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{property.rating.toFixed(2)}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">Direct rate guarantee</span>
                </div>
              </div>

              {/* Date & Guest Inputs */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-2xl border border-slate-300">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Check-In
                    </label>
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer"
                    />
                  </div>
                  <div className="border-l border-slate-200 pl-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Check-Out
                    </label>
                    <input
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full text-xs font-semibold text-slate-900 focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>

                <div className="bg-white p-3 rounded-2xl border border-slate-300">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Number of Guests (Max {property.maxGuests})
                  </label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="w-full text-xs font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                  >
                    {Array.from({ length: property.maxGuests }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Optional Add-on Packages */}
              <div>
                <label className="text-xs font-bold text-sky-950 uppercase tracking-wider flex items-center justify-between mb-2">
                  <span>Upgrade Your Stay</span>
                  <span className="text-[10px] text-sky-800 font-semibold">Optional</span>
                </label>
                <div className="space-y-2">
                  {AVAILABLE_ADDONS.map((addon) => {
                    if (addon.id === 'addon-pet-pass' && !property.isPetFriendly) {
                      return null;
                    }
                    const isChecked = selectedAddonIds.includes(addon.id);
                    return (
                      <div
                        key={addon.id}
                        onClick={() => toggleAddon(addon.id)}
                        className={`p-2.5 rounded-xl border text-xs cursor-pointer transition flex items-start justify-between space-x-2 ${
                          isChecked
                            ? 'bg-[#fbf1ef] border-[#cf7166] text-sky-950 shadow-xs'
                            : 'bg-white border-sky-200 hover:border-sky-300 text-slate-700'
                        }`}
                      >
                        <div className="flex items-start space-x-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            className="mt-0.5 rounded text-[#cf7166] focus:ring-[#cf7166] cursor-pointer"
                          />
                          <div>
                            <p className="font-bold text-sky-950">{addon.name}</p>
                            <p className="text-[11px] text-slate-500 leading-tight mt-0.5">{addon.description}</p>
                          </div>
                        </div>
                        <span className="font-bold text-[#b8594e] shrink-0">+${addon.price}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Transparent Fee Breakdown */}
              <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-sky-100">
                <div className="flex justify-between">
                  <span>${currentNightlyRate} × {nights} nights</span>
                  <span className="font-medium text-sky-950">${rentalSubtotal}</span>
                </div>

                <div className="flex justify-between">
                  <span>Professional Departure Cleaning</span>
                  <span className="font-medium text-sky-950">${cleaningFee}</span>
                </div>

                <div className="flex justify-between">
                  <span>Worcester County Room Tax (5%)</span>
                  <span className="font-medium text-sky-950">${worcesterRoomTax.toFixed(2)}</span>
                </div>

                <div className="flex justify-between">
                  <span>Maryland State Sales Tax (6%)</span>
                  <span className="font-medium text-sky-950">${mdSalesTax.toFixed(2)}</span>
                </div>

                <div className="flex justify-between">
                  <span>Direct Guest Booking & Keyless Tech Fee</span>
                  <span className="font-medium text-sky-950">${serviceFee}</span>
                </div>

                {addonsCost > 0 && (
                  <div className="flex justify-between text-[#b8594e] font-semibold">
                    <span>Selected Add-on Packages ({selectedAddons.length})</span>
                    <span>+${addonsCost}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-sky-200 flex justify-between items-baseline">
                  <div>
                    <span className="text-base font-bold text-sky-950">Total Stay Price</span>
                    <p className="text-[10px] text-slate-400">All taxes & fees included • No hidden costs</p>
                  </div>
                  <span className="text-2xl font-black text-sky-950 font-['Outfit']">
                    ${totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Instant Book CTA */}
              <button
                onClick={handleCheckoutClick}
                className="w-full py-4 px-6 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold rounded-2xl shadow-sm transition duration-150 flex items-center justify-center space-x-2 text-sm cursor-pointer"
              >
                <CreditCard className="w-4 h-4 text-white" />
                <span>Reserve & Pay Securely</span>
                <ChevronRight className="w-4 h-4 text-white" />
              </button>

              <div className="flex items-center justify-center space-x-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-4 h-4 text-sky-700" />
                <span>256-Bit Encrypted • Digital Keyless Entry Guaranteed</span>
              </div>

            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
