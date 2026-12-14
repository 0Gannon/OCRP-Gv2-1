import React, { useState } from 'react';
import { 
  CheckCircle, 
  Key, 
  Wifi, 
  MapPin, 
  Calendar, 
  Printer, 
  Smartphone, 
  Car, 
  ArrowRight, 
  Sparkles,
  Download,
  Check
} from 'lucide-react';
import { BookingReservation } from '../../types';

export interface BookingAutomationSummary {
  guestConfirmationSent: boolean;
  ownerNotificationSent: boolean;
  checkoutCleaningDate: string;
  cleaningAssignedTo?: string;
}

interface BookingSuccessModalProps {
  reservation: BookingReservation;
  automationSummary?: BookingAutomationSummary | null;
  onClose: () => void;
  onOpenGuestPortal: () => void;
}

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  reservation,
  automationSummary,
  onClose,
  onOpenGuestPortal
}) => {
  const [smsSent, setSmsSent] = useState(false);

  const handleSendSms = () => {
    setSmsSent(true);
    setTimeout(() => setSmsSent(false), 4000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Top Ocean Header */}
        <div className="bg-sky-800 p-8 text-white text-center relative">
          <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 text-white flex items-center justify-center mx-auto mb-3 shadow-xl">
            <CheckCircle className="w-10 h-10 text-emerald-300" />
          </div>
          <span className="text-xs uppercase font-extrabold tracking-widest text-sky-200">
            Payment Authorized & Guaranteed
          </span>
          <h2 className="text-2xl sm:text-3xl font-black font-['Outfit'] mt-1">
            You’re Vacationing in Ocean City!
          </h2>
          <p className="text-sm text-sky-100 mt-1">
            Confirmation Code: <span className="font-mono font-bold text-white bg-white/20 px-2 py-0.5 rounded">{reservation.id}</span>
          </p>
        </div>

        {/* Voucher Body */}
        <div className="p-6 sm:p-8 space-y-6">
          
          {/* Keyless Smart Lock Box */}
          <div className="bg-sky-950 text-white p-5 rounded-2xl shadow-lg border border-sky-900">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Key className="w-5 h-5 text-teal-400" />
                <h4 className="font-bold text-sm font-['Outfit'] text-white">
                  Keyless Digital Door Access
                </h4>
              </div>
              <span className="text-[10px] bg-teal-500/20 text-teal-300 border border-teal-500/40 px-2 py-0.5 rounded-full font-semibold">
                Active at 4:00 PM Arrival
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Keypad PIN</span>
                <span className="text-2xl font-mono font-black text-teal-300 tracking-wider">
                  {reservation.doorCode}
                </span>
              </div>

              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Wi-Fi Network</span>
                <span className="text-xs font-mono font-semibold text-white truncate block">
                  {reservation.wifiNetwork}
                </span>
                <span className="text-[10px] text-teal-400 font-mono mt-0.5 block">Pass: {reservation.wifiPassword}</span>
              </div>

              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Parking Permit</span>
                <span className="text-xs font-mono font-bold text-white block">
                  {reservation.parkingPassCode}
                </span>
                <span className="text-[10px] text-slate-400 block">Place on dash</span>
              </div>
            </div>
          </div>

          {/* Reservation Breakdown */}
          <div className="space-y-3 text-xs border border-slate-200 rounded-2xl p-4 bg-slate-50">
            <div className="flex items-start justify-between pb-3 border-b border-slate-200">
              <div>
                <h5 className="font-bold text-slate-900 text-sm">{reservation.propertyName}</h5>
                <p className="text-slate-500 flex items-center space-x-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{reservation.propertyAddress}</span>
                </p>
              </div>
              <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                ${reservation.totalAmount.toFixed(2)} PAID
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-slate-400 text-[11px]">Guest Name:</span>
                <p className="font-bold text-slate-800">{reservation.guestName}</p>
                <p className="text-slate-500 text-[10px]">{reservation.guestEmail}</p>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">Stay Dates:</span>
                <p className="font-bold text-slate-800">{reservation.checkInDate} to {reservation.checkOutDate}</p>
                <p className="text-slate-500 text-[10px]">{reservation.nightsCount} Nights • {reservation.guestsCount} Guests</p>
              </div>
            </div>
          </div>

          {automationSummary && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 space-y-2 text-xs text-sky-950">
              <div className="font-bold flex items-center gap-1.5 text-sky-900">
                <Sparkles className="w-4 h-4 text-[#cf7166]" />
                <span>Automated Booking & Operations Workflows Triggered</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="bg-white rounded-xl p-2.5 border border-sky-100 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {automationSummary.guestConfirmationSent
                      ? 'Guest Confirmation sent'
                      : 'Guest Confirmation queued'}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-sky-100 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {automationSummary.ownerNotificationSent
                      ? 'Owner Notification sent'
                      : 'Owner Notification queued'}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-sky-100 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#bd6257] shrink-0" />
                  <span>
                    Cleaning {automationSummary.checkoutCleaningDate} (
                    {automationSummary.cleaningAssignedTo || 'Sent to PM Queue'})
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Action Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              onClick={handleSendSms}
              className="py-3 px-4 rounded-xl border border-slate-300 hover:border-slate-400 text-slate-800 font-semibold text-xs flex items-center justify-center space-x-2 transition cursor-pointer"
            >
              <Smartphone className="w-4 h-4 text-teal-600" />
              <span>{smsSent ? 'SMS Sent to ' + reservation.guestPhone : 'Text Pin to My Phone'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="py-3 px-4 rounded-xl border border-slate-300 hover:border-slate-400 text-slate-800 font-semibold text-xs flex items-center justify-center space-x-2 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Print Rental Receipt</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={onClose}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              Done / Return to Listings
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenGuestPortal();
              }}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-center space-x-2 transition shadow-md cursor-pointer"
            >
              <span>View in Guest Access Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};
