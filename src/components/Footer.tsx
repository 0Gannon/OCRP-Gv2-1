import React from 'react';
import { 
  Waves, 
  MapPin, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Heart,
  ExternalLink
} from 'lucide-react';
import { ActiveTab } from './Navbar';

interface FooterProps {
  setActiveTab: (tab: ActiveTab) => void;
  onOpenAppraisal: () => void;
  onOpenGuestPortal: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  setActiveTab,
  onOpenAppraisal,
  onOpenGuestPortal
}) => {
  return (
    <footer className="bg-[#0b1f33] text-sky-200/70 text-xs border-t border-sky-900/60 pt-12 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-700 flex items-center justify-center text-white font-black shadow-md">
                <Waves className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-black text-white font-['Outfit']">
                OC RENTAL <span className="text-[#e09187]">PRO</span>
              </span>
            </div>
            <p className="text-sky-100/70 text-xs leading-relaxed max-w-sm">
              Ocean City, Maryland’s premier full-service vacation rental management company. Combining boutique coastal hospitality, AI-driven dynamic pricing, automated guest messaging, and direct booking technology.
            </p>
            <div className="pt-2 flex items-center space-x-2 text-sky-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-sky-300" />
              <span>Town of Ocean City & Worcester County Certified STR Operator</span>
            </div>
          </div>

          {/* Guest Services */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
              Vacation Rentals
            </h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => setActiveTab('booking')} className="hover:text-white transition cursor-pointer">
                  Browse OC Rentals
                </button>
              </li>
              <li>
                <button onClick={onOpenGuestPortal} className="hover:text-white transition cursor-pointer">
                  Guest Keyless Access Portal
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('booking')} className="hover:text-white transition cursor-pointer">
                  Oceanfront Penthouses
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('booking')} className="hover:text-white transition cursor-pointer">
                  Bayside Boat Slip Condos
                </button>
              </li>
            </ul>
          </div>

          {/* Host Technology */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
              Host Platform
            </h4>
            <ul className="space-y-2">
              <li>
                <button onClick={() => setActiveTab('owner_dashboard')} className="hover:text-white transition cursor-pointer">
                  Host Command Dashboard
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('dynamic_pricing')} className="hover:text-white transition cursor-pointer">
                  Dynamic Pricing Engine
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('guest_automation')} className="hover:text-white transition cursor-pointer">
                  Automated Messaging
                </button>
              </li>
              <li>
                <button onClick={() => setActiveTab('channel_sync')} className="hover:text-white transition cursor-pointer">
                  Airbnb & VRBO Multi-Sync
                </button>
              </li>
              <li>
                <button onClick={onOpenAppraisal} className="text-[#e09187] hover:text-white font-semibold transition cursor-pointer">
                  Free Revenue Appraisal
                </button>
              </li>
            </ul>
          </div>

          {/* Local Contact Info */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
              Ocean City Office
            </h4>
            <div className="space-y-2.5 text-xs text-sky-100/70">
              <p className="flex items-start space-x-2">
                <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>12808 Coastal Highway<br />Ocean City, MD 21842</span>
              </p>
              <p className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-sky-400 shrink-0" />
                <span>(410) 289-PROS (7767)</span>
              </p>
              <p className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                <span>hello@ocrentalpro.com</span>
              </p>
            </div>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-sky-900/60 flex flex-col sm:flex-row items-center justify-between text-[11px] text-sky-300/60 gap-4">
          <p>© {new Date().getFullYear()} OC Rental Pro LLC. All rights reserved. Ocean City, Maryland.</p>
          <div className="flex space-x-4">
            <span>Ocean City Municipal Code Title 14 Compliant</span>
            <span>•</span>
            <span>Worcester County Tax ID: MD-WCR-88219</span>
          </div>
        </div>

      </div>
    </footer>
  );
};
