import React from 'react';
import { 
  Star, 
  MapPin, 
  Bed, 
  Bath, 
  Users, 
  Car, 
  ShieldCheck, 
  Waves, 
  Anchor, 
  Dog, 
  CheckCircle,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { Property } from '../../types';

interface PropertyCardProps {
  property: Property;
  onSelectProperty: (property: Property) => void;
  calculatedPricePerNight?: number;
  nightsCount?: number;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onSelectProperty,
  calculatedPricePerNight,
  nightsCount = 3
}) => {
  const displayPrice = calculatedPricePerNight || property.summerPrice;
  const estimatedTotal = displayPrice * nightsCount;

  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-sky-100 hover:border-sky-300 flex flex-col group">
      {/* Image Banner */}
      <div className="relative aspect-[16/10] overflow-hidden bg-sky-50">
        <img
          src={property.featuredImage}
          alt={property.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        

        {/* View Type Badge */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="bg-sky-950/85 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-full flex items-center space-x-1 shadow-sm">
            {property.viewType.includes('Ocean') ? (
              <Waves className="w-3 h-3 text-sky-300" />
            ) : property.hasBoatSlip ? (
              <Anchor className="w-3 h-3 text-sky-300" />
            ) : (
              <MapPin className="w-3 h-3 text-sky-300" />
            )}
            <span>{property.viewType}</span>
          </span>

          {property.isPetFriendly && (
            <span className="bg-sky-900/90 backdrop-blur-md text-sky-200 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center space-x-1 shadow-sm">
              <Dog className="w-3 h-3 text-sky-300" />
              <span>Pet Friendly</span>
            </span>
          )}
        </div>

        {/* Rating Badge */}
        <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-md text-slate-900 px-2.5 py-1 rounded-full text-xs font-bold flex items-center space-x-1 shadow">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span>{property.rating.toFixed(2)}</span>
          <span className="text-slate-400 font-normal">({property.reviewsCount})</span>
        </div>

        {/* Street Address & License on bottom */}
        <div className="absolute bottom-3 left-3 right-3 text-white">
          <p className="text-xs font-medium text-sky-100 flex items-center space-x-1 drop-shadow">
            <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="truncate">{property.streetAddress}</span>
          </p>
        </div>
      </div>

      {/* Property Details Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Tagline / Title */}
          <h3 className="text-lg font-bold text-sky-950 font-['Outfit'] group-hover:text-sky-700 transition line-clamp-1">
            {property.title}
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5 line-clamp-1">
            {property.tagline}
          </p>

          {/* Specs Row */}
          <div className="grid grid-cols-4 gap-2 my-4 py-2.5 px-3 bg-sky-50/70 rounded-xl border border-sky-100/80 text-center text-xs text-sky-950">
            <div className="flex flex-col items-center">
              <div className="flex items-center space-x-1 text-sky-950 font-bold">
                <Bed className="w-3.5 h-3.5 text-sky-600" />
                <span>{property.bedrooms}</span>
              </div>
              <span className="text-[10px] text-sky-800/70">Bedrooms</span>
            </div>

            <div className="flex flex-col items-center">
              <div className="flex items-center space-x-1 text-sky-950 font-bold">
                <Bath className="w-3.5 h-3.5 text-sky-600" />
                <span>{property.bathrooms}</span>
              </div>
              <span className="text-[10px] text-sky-800/70">Baths</span>
            </div>

            <div className="flex flex-col items-center">
              <div className="flex items-center space-x-1 text-sky-950 font-bold">
                <Users className="w-3.5 h-3.5 text-sky-600" />
                <span>{property.maxGuests}</span>
              </div>
              <span className="text-[10px] text-sky-800/70">Sleeps</span>
            </div>

            <div className="flex flex-col items-center">
              <div className="flex items-center space-x-1 text-sky-950 font-bold">
                <Car className="w-3.5 h-3.5 text-sky-600" />
                <span>{property.parkingSpaces}</span>
              </div>
              <span className="text-[10px] text-sky-800/70">Parking</span>
            </div>
          </div>

          {/* Key Amenities preview */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {property.amenities.slice(0, 3).map((amenity) => (
              <span
                key={amenity}
                className="text-[11px] font-semibold bg-sky-50 text-sky-900 px-2.5 py-0.5 rounded-lg border border-sky-200"
              >
                {amenity}
              </span>
            ))}
            {property.amenities.length > 3 && (
              <span className="text-[11px] font-medium bg-slate-100 text-slate-500 px-2 py-0.5 rounded-lg">
                +{property.amenities.length - 3} more
              </span>
            )}
          </div>
        </div>

        {/* Pricing & CTA */}
        <div className="pt-3 border-t border-sky-100 flex items-center justify-between">
          <div>
            <div className="flex items-baseline space-x-1">
              <span className="text-2xl font-black text-sky-950 font-['Outfit']">
                ${displayPrice}
              </span>
              <span className="text-xs text-slate-500">/ night</span>
            </div>
            <p className="text-[11px] text-[#b8594e] font-semibold">
              ${estimatedTotal} total • {nightsCount} nights
            </p>
          </div>

          <button
            onClick={() => onSelectProperty(property)}
            className="px-4 py-2.5 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl transition flex items-center space-x-1.5 shadow-sm cursor-pointer"
          >
            <span>Book Direct</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* Channel Sync Notice */}
        <div className="mt-2.5 pt-2 border-t border-sky-100/70 flex items-center justify-between text-[10px] text-slate-400">
          <div className="flex items-center space-x-1 text-sky-800 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Real-time calendar synced</span>
          </div>
          <span className="font-mono text-slate-400">{property.rentalLicense}</span>
        </div>
      </div>
    </div>
  );
};
