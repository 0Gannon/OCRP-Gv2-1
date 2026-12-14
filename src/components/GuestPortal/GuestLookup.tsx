import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Search, 
  Key, 
  Wifi, 
  MapPin, 
  Calendar, 
  Phone, 
  Copy, 
  Check, 
  Clock, 
  Utensils, 
  Car, 
  Compass, 
  Send, 
  Bot, 
  HelpCircle,
  FileCheck
} from 'lucide-react';
import { BookingReservation } from '../../types';
import { askGuestAssistant } from '../../services/aiService';

interface GuestLookupProps {
  reservations: BookingReservation[];
  defaultReservationId?: string;
}

export const GuestLookup: React.FC<GuestLookupProps> = ({
  reservations,
  defaultReservationId
}) => {
  const [searchQuery, setSearchQuery] = useState(defaultReservationId || 'OCRP-84920');
  const [activeReservation, setActiveReservation] = useState<BookingReservation | null>(
    reservations.find(r => r.id === defaultReservationId) || reservations[0] || null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Chat with AI Concierge
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'concierge'; text: string }>>([
    {
      sender: 'concierge',
      text: 'Hello! I am your 24/7 Ocean City Concierge Assistant. Ask me about parking permits, best steamed blue crabs, beach rules, or checkout steps!'
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim().toLowerCase();
    const found = reservations.find(r => 
      r.id.toLowerCase().includes(query) || 
      r.guestEmail.toLowerCase().includes(query) ||
      r.guestName.toLowerCase().includes(query)
    );
    if (found) {
      setActiveReservation(found);
    } else {
      alert(`No active booking found matching "${searchQuery}". Please verify your reservation ID (e.g. OCRP-84920).`);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userText = chatInput.trim();
    setChatMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setChatInput('');
    setIsTyping(true);

    try {
      const response = await askGuestAssistant(userText, {
        propertyName: activeReservation?.propertyName,
        guestName: activeReservation?.guestName
      });
      setIsTyping(false);
      setChatMessages(prev => [...prev, { sender: 'concierge', text: response }]);
    } catch (err) {
      setIsTyping(false);
      setChatMessages(prev => [
        ...prev, 
        { sender: 'concierge', text: 'Our Ocean City team is available 24/7 at (410) 289-PROS for urgent assistance!' }
      ]);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fadeIn">
      {/* Hero Header */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold mb-3 border border-teal-500/30">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            <span>Ocean City Guest Access & Stay Concierge</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black font-['Outfit'] tracking-tight">
            Manage Your Stay & Access Keyless Entry
          </h1>
          <p className="mt-2 text-slate-300 text-sm">
            Enter your reservation confirmation code or email to retrieve your smart lock PIN, Wi-Fi passwords, parking permit, and live concierge assistance.
          </p>

          {/* Search Box */}
          <form onSubmit={handleSearch} className="mt-6 flex flex-col sm:flex-row gap-2 max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Enter Reservation ID (e.g. OCRP-84920)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-800 text-white placeholder-slate-400 text-sm rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
            </div>
            <button
              type="submit"
              className="py-3 px-6 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
            >
              Find Stay
            </button>
          </form>
        </div>

        {/* Decorative backdrop */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-cover bg-right hidden md:block"
             style={{ backgroundImage: "url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80')" }} />
      </div>

      {activeReservation ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Stay Details */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Stay Card Banner */}
            <div className="bg-white rounded-3xl p-6 shadow-md border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                <div>
                  <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-200">
                    {activeReservation.id}
                  </span>
                  <h3 className="text-xl font-black text-slate-900 font-['Outfit'] mt-1">
                    {activeReservation.propertyName}
                  </h3>
                  <p className="text-xs text-slate-500 flex items-center space-x-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" />
                    <span>{activeReservation.propertyAddress}</span>
                  </p>
                </div>

                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full">
                    {activeReservation.status}
                  </span>
                  <p className="text-xs text-slate-400 mt-1">
                    Booked via {activeReservation.channel}
                  </p>
                </div>
              </div>

              {/* Arrival / Departure Bar */}
              <div className="grid grid-cols-2 gap-3 py-4 border-b border-slate-100 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-medium block">Check-In:</span>
                  <span className="text-sm font-bold text-slate-900 block mt-0.5">
                    {activeReservation.checkInDate}
                  </span>
                  <span className="text-[11px] text-teal-700 font-semibold">4:00 PM Keyless Access</span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-medium block">Check-Out:</span>
                  <span className="text-sm font-bold text-slate-900 block mt-0.5">
                    {activeReservation.checkOutDate}
                  </span>
                  <span className="text-[11px] text-amber-700 font-semibold">10:00 AM Departure</span>
                </div>
              </div>

              {/* Digital Smart Keys Grid */}
              <div className="pt-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Your Digital Access Passes
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  {/* Smart Door Code */}
                  <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between shadow-md">
                    <div>
                      <span className="text-[10px] text-teal-400 font-bold uppercase tracking-wider block">
                        Front Door Keypad PIN
                      </span>
                      <span className="text-2xl font-mono font-black text-white tracking-widest block mt-0.5">
                        {activeReservation.doorCode}
                      </span>
                      <span className="text-[10px] text-slate-400">Touch checkmark to lock</span>
                    </div>
                    <button
                      onClick={() => copyToClipboard(activeReservation.doorCode, 'door')}
                      className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                      title="Copy door code"
                    >
                      {copiedKey === 'door' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* High Speed Wi-Fi */}
                  <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between shadow-md">
                    <div>
                      <span className="text-[10px] text-teal-400 font-bold uppercase tracking-wider block">
                        High-Speed Wi-Fi
                      </span>
                      <span className="text-xs font-mono font-bold text-white block mt-0.5 truncate max-w-[140px]">
                        {activeReservation.wifiNetwork}
                      </span>
                      <span className="text-[11px] text-slate-300 font-mono block">
                        Pass: {activeReservation.wifiPassword}
                      </span>
                    </div>
                    <button
                      onClick={() => copyToClipboard(activeReservation.wifiPassword, 'wifi')}
                      className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                      title="Copy Wi-Fi password"
                    >
                      {copiedKey === 'wifi' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Parking Permit */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                        Parking Permit #
                      </span>
                      <span className="text-sm font-mono font-bold text-slate-900 block">
                        {activeReservation.parkingPassCode}
                      </span>
                    </div>
                    <Car className="w-5 h-5 text-teal-600" />
                  </div>

                  {/* 24/7 Operations Line */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                        Local OC Dispatch
                      </span>
                      <span className="text-sm font-bold text-teal-700 block">
                        (410) 289-PROS
                      </span>
                    </div>
                    <Phone className="w-5 h-5 text-teal-600" />
                  </div>

                </div>
              </div>

            </div>

            {/* Ocean City Local Guide & Rules */}
            <div className="bg-white rounded-3xl p-6 shadow-md border border-slate-200 space-y-4">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-2">
                <Compass className="w-4 h-4 text-teal-600" />
                <span>Ocean City, MD Stay Essentials</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-sky-50/70 rounded-xl border border-sky-100">
                  <p className="font-bold text-sky-950 flex items-center space-x-1.5 mb-1">
                    <Car className="w-3.5 h-3.5 text-sky-600" />
                    <span>Coastal Highway Bus ($4 Pass)</span>
                  </p>
                  <p className="text-sky-900/80 leading-relaxed">
                    Ride anywhere between 1st St Inlet and 144th St Delaware line 24/7 for $4 all-day pass. Stops right outside on Coastal Hwy.
                  </p>
                </div>

                <div className="p-3 bg-teal-50/70 rounded-xl border border-teal-100">
                  <p className="font-bold text-teal-950 flex items-center space-x-1.5 mb-1">
                    <Utensils className="w-3.5 h-3.5 text-teal-600" />
                    <span>Steamed Blue Crabs Nearby</span>
                  </p>
                  <p className="text-teal-900/80 leading-relaxed">
                    Check out The Crab Bag (130th St) or Higgins (31st St). Order hot #1 Jumbos with heavy Old Bay seasoning!
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: 24/7 Live Concierge Assistant */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl shadow-lg border border-slate-200 overflow-hidden flex flex-col h-[580px]">
              {/* Chat Header */}
              <div className="bg-slate-900 p-4 text-white flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-full bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm font-['Outfit']">OC Rental Pro Concierge</h4>
                    <p className="text-[11px] text-emerald-400 flex items-center space-x-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>Online • Instant Ocean City Local Answers</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Chat Messages Log */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/60 text-xs">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3 shadow-xs whitespace-pre-line leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-teal-600 text-white rounded-br-xs'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}

                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-white border border-slate-200 p-3 rounded-2xl rounded-bl-xs flex space-x-1 items-center">
                      <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce"></div>
                      <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]"></div>
                      <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick suggestion prompt chips */}
              <div className="p-2 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto text-[11px]">
                {['Where do I park extra cars?', 'What is the trash schedule?', 'Best blue crabs nearby?'].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => {
                      setChatInput(prompt);
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex items-center space-x-2">
                <input
                  type="text"
                  placeholder="Ask a question about your stay..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="p-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold transition disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

        </div>
      ) : (
        <div className="bg-white p-12 text-center rounded-3xl border border-slate-200">
          <HelpCircle className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800">No Reservation Loaded</h3>
          <p className="text-sm text-slate-500 mt-1">
            Search for an active reservation above or book a new stay.
          </p>
        </div>
      )}
    </div>
  );
};
