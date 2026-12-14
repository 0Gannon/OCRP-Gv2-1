import React, { useState } from 'react';
import { 
  X, 
  Lock, 
  ShieldCheck, 
  CreditCard, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  Sparkles,
  Smartphone,
  Calendar,
  MapPin,
  Building2,
  FileText
} from 'lucide-react';
import { Property, BookingAddon, BookingReservation } from '../../types';

interface CheckoutModalProps {
  bookingData: {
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
  };
  onClose: () => void;
  onPaymentSuccess: (reservation: BookingReservation) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  bookingData,
  onClose,
  onPaymentSuccess
}) => {
  const [paymentMethod, setPaymentMethod] = useState<'Credit Card' | 'Apple Pay' | 'Google Pay'>('Credit Card');
  
  // Guest details
  const [guestName, setGuestName] = useState('Alex Morgan');
  const [guestEmail, setGuestEmail] = useState('alex.morgan@vacationer.com');
  const [guestPhone, setGuestPhone] = useState('(301) 555-0144');
  
  // Card details
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExp, setCardExp] = useState('08/28');
  const [cardCvc, setCardCvc] = useState('789');
  const [billingZip, setBillingZip] = useState('21842'); // Ocean City ZIP!
  const [agreeTerms, setAgreeTerms] = useState(true);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');

  const handlePayNow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms) {
      alert('Please agree to Ocean City rental terms and house rules.');
      return;
    }

    setIsProcessing(true);
    setProcessingStep('Connecting to secure banking gateway...');

    setTimeout(() => {
      setProcessingStep('Authorizing 256-bit 3D-Secure payment...');
    }, 800);

    setTimeout(() => {
      setProcessingStep('Generating digital keypad access PIN & Worcester County permit...');
    }, 1600);

    setTimeout(() => {
      setIsProcessing(false);

      // Generate realistic booking voucher
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const randomDoorPin = `${Math.floor(1000 + Math.random() * 9000)}#`;
      const reservationId = `OCRP-${randomSuffix}`;

      const newReservation: BookingReservation = {
        id: reservationId,
        propertyId: bookingData.property.id,
        propertyName: bookingData.property.title,
        propertyImage: bookingData.property.featuredImage,
        propertyAddress: bookingData.property.streetAddress,
        guestName,
        guestEmail,
        guestPhone,
        checkInDate: bookingData.checkInDate,
        checkOutDate: bookingData.checkOutDate,
        nightsCount: bookingData.nightsCount,
        guestsCount: bookingData.guestsCount,
        nightlyRate: bookingData.nightlyRate,
        subtotal: bookingData.subtotal,
        cleaningFee: bookingData.cleaningFee,
        worcesterRoomTax: bookingData.worcesterRoomTax,
        mdSalesTax: bookingData.mdSalesTax,
        serviceFee: bookingData.serviceFee,
        addonsCost: bookingData.addonsCost,
        selectedAddons: bookingData.selectedAddons,
        totalAmount: bookingData.totalAmount,
        paymentMethod,
        paymentStatus: 'PAID',
        transactionId: `txn_oc_${Math.random().toString(36).substring(2, 11)}`,
        doorCode: randomDoorPin,
        wifiNetwork: `${bookingData.property.neighborhood.replace(/\s+/g, '')}_Guest`,
        wifiPassword: 'OceanBreeze2026!',
        parkingPassCode: `OC-PERMIT-${Math.floor(100 + Math.random() * 900)}`,
        createdAt: new Date().toISOString().split('T')[0],
        channel: 'Direct Website',
        status: 'Confirmed'
      };

      onPaymentSuccess(newReservation);
    }, 2400);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-lg font-['Outfit']">Secure Guest Checkout</h3>
              <p className="text-xs text-slate-400 flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>256-Bit SSL Encrypted • Direct Host Guarantee</span>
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

        {/* Content Body */}
        <form onSubmit={handlePayNow} className="p-6 grid grid-cols-1 md:grid-cols-12 gap-8">
          
          {/* Left Form: Payment Details */}
          <div className="md:col-span-7 space-y-6">
            
            {/* Express Pay Options */}
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
                Express Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Credit Card')}
                  className={`py-3 px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center space-y-1 transition cursor-pointer ${
                    paymentMethod === 'Credit Card'
                      ? 'border-[#cf7166] bg-[#fbf1ef] text-sky-950 ring-2 ring-[#cf7166]/20'
                      : 'border-sky-200 hover:border-sky-300 text-sky-900 bg-sky-50/50'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-[#cf7166]" />
                  <span>Credit Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('Apple Pay')}
                  className={`py-3 px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center space-y-1 transition cursor-pointer ${
                    paymentMethod === 'Apple Pay'
                      ? 'border-[#cf7166] bg-[#fbf1ef] text-sky-950 ring-2 ring-[#cf7166]/20'
                      : 'border-sky-200 hover:border-sky-300 text-sky-900 bg-sky-50/50'
                  }`}
                >
                  <span className="text-base font-black">Pay</span>
                  <span className="text-[10px] text-slate-500">1-Touch Pay</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('Google Pay')}
                  className={`py-3 px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center space-y-1 transition cursor-pointer ${
                    paymentMethod === 'Google Pay'
                      ? 'border-[#cf7166] bg-[#fbf1ef] text-sky-950 ring-2 ring-[#cf7166]/20'
                      : 'border-sky-200 hover:border-sky-300 text-sky-900 bg-sky-50/50'
                  }`}
                >
                  <span className="text-sm font-black text-sky-600">G Pay</span>
                  <span className="text-[10px] text-slate-500">Instant Pay</span>
                </button>
              </div>
            </div>

            {/* Guest Information */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Guest Contact (For Smart Lock Delivery)
              </label>

              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                  Primary Renter Name (Must be 25+ years old)
                </label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Email (Booking Receipt)
                  </label>
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Mobile Phone (For SMS Door Code)
                  </label>
                  <input
                    type="tel"
                    required
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>
            </div>

            {/* Credit Card Input Block */}
            {paymentMethod === 'Credit Card' && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Card Credentials</span>
                  <div className="flex space-x-1.5 text-[10px] text-slate-400 font-mono">
                    <span className="px-1.5 py-0.5 bg-white border rounded">VISA</span>
                    <span className="px-1.5 py-0.5 bg-white border rounded">MC</span>
                    <span className="px-1.5 py-0.5 bg-white border rounded">AMEX</span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">Card Number</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-500 block mb-1">Expires</label>
                    <input
                      type="text"
                      value={cardExp}
                      onChange={(e) => setCardExp(e.target.value)}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 block mb-1">CVC Code</label>
                    <input
                      type="text"
                      value={cardCvc}
                      onChange={(e) => setCardCvc(e.target.value)}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500 block mb-1">Billing ZIP</label>
                    <input
                      type="text"
                      value={billingZip}
                      onChange={(e) => setBillingZip(e.target.value)}
                      className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Terms checkbox */}
            <div className="pt-2">
              <label className="flex items-start space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-1 rounded text-[#cf7166] focus:ring-[#cf7166]"
                />
                <span className="text-xs text-slate-600">
                  I agree to the Ocean City rental agreement, Town quiet hours (10 PM - 8 AM), and confirm that the primary guest is at least 25 years old. Free cancellation up to 14 days before arrival.
                </span>
              </label>
            </div>

            {/* Pay Button / Loading State */}
            <button
              type="submit"
              disabled={isProcessing}
              className={`w-full py-4 px-6 rounded-2xl font-bold text-white transition duration-150 flex items-center justify-center space-x-2 shadow-sm cursor-pointer ${
                isProcessing
                  ? 'bg-slate-300 cursor-not-allowed'
                  : 'bg-[#cf7166] hover:bg-[#bd6257]'
              }`}
            >
              {isProcessing ? (
                <div className="flex items-center space-x-2 text-white text-sm">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>{processingStep}</span>
                </div>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-white" />
                  <span>Confirm & Authorize ${bookingData.totalAmount.toFixed(2)}</span>
                </>
              )}
            </button>
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="md:col-span-5 bg-sky-50/70 p-5 rounded-2xl border border-sky-100 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-sky-950 uppercase tracking-wider mb-3">
                Reservation Summary
              </h4>

              {/* Property mini card */}
              <div className="flex space-x-3 pb-4 border-b border-slate-200">
                <img
                  src={bookingData.property.featuredImage}
                  alt={bookingData.property.title}
                  className="w-20 h-16 object-cover rounded-xl shrink-0"
                />
                <div>
                  <h5 className="text-xs font-bold text-slate-900 line-clamp-1">
                    {bookingData.property.title}
                  </h5>
                  <p className="text-[11px] text-slate-500">{bookingData.property.neighborhood}</p>
                  <p className="text-[11px] text-teal-700 font-semibold mt-1">
                    {bookingData.nightsCount} Nights • {bookingData.guestsCount} Guests
                  </p>
                </div>
              </div>

              {/* Dates */}
              <div className="py-3 border-b border-slate-200 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Check-In:</span>
                  <span className="font-semibold text-slate-900">{bookingData.checkInDate} (4:00 PM)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Check-Out:</span>
                  <span className="font-semibold text-slate-900">{bookingData.checkOutDate} (10:00 AM)</span>
                </div>
              </div>

              {/* Itemized charges */}
              <div className="py-3 border-b border-slate-200 text-xs space-y-2">
                <div className="flex justify-between text-slate-600">
                  <span>Rental Nights Subtotal</span>
                  <span className="font-medium text-slate-900">${bookingData.subtotal}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Departure Cleaning Fee</span>
                  <span className="font-medium text-slate-900">${bookingData.cleaningFee}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Worcester Co. 5% Room Tax</span>
                  <span className="font-medium text-slate-900">${bookingData.worcesterRoomTax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Maryland 6% Sales Tax</span>
                  <span className="font-medium text-slate-900">${bookingData.mdSalesTax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Keyless Check-In Tech Fee</span>
                  <span className="font-medium text-slate-900">${bookingData.serviceFee}</span>
                </div>
                {bookingData.addonsCost > 0 && (
                  <div className="flex justify-between text-teal-700 font-medium">
                    <span>Upgrades ({bookingData.selectedAddons.length})</span>
                    <span>+${bookingData.addonsCost}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Total */}
            <div className="pt-4">
              <div className="flex justify-between items-baseline mb-2">
                <span className="font-bold text-slate-900">Total Charged Today:</span>
                <span className="text-2xl font-black text-slate-950 font-['Outfit']">
                  ${bookingData.totalAmount.toFixed(2)}
                </span>
              </div>
              <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-[11px] text-emerald-800 flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Zero OTA guest service fees (saved ~$280 vs Airbnb)</span>
              </div>
            </div>

          </div>

        </form>

      </div>
    </div>
  );
};
