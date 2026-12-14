import React, { useState } from 'react';
import { 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Calendar, 
  Link, 
  Copy, 
  Check, 
  Sliders, 
  ShieldCheck, 
  ExternalLink,
  Layers,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { ChannelSyncInfo, Property, BookingReservation } from '../../types';

interface ChannelManagerProps {
  channels: ChannelSyncInfo[];
  properties: Property[];
  reservations: BookingReservation[];
}

export const ChannelManager: React.FC<ChannelManagerProps> = ({
  channels,
  properties,
  reservations
}) => {
  const [channelList, setChannelList] = useState<ChannelSyncInfo[]>(channels);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const handleSyncAll = () => {
    setIsSyncingAll(true);
    setSyncStatusMsg('Connecting to Airbnb, VRBO & Booking.com APIs...');

    setTimeout(() => {
      setSyncStatusMsg('Checking 2-way availability and blocking conflicting dates...');
    }, 1000);

    setTimeout(() => {
      setIsSyncingAll(false);
      setSyncStatusMsg('All 5 Ocean City properties synchronized! 0 double-booking conflicts.');
      
      // Update last synced timestamps
      setChannelList(prev => prev.map(c => ({
        ...c,
        status: 'Connected',
        lastSyncedAt: 'Just now'
      })));

      setTimeout(() => setSyncStatusMsg(null), 5000);
    }, 2200);
  };

  const copyUrl = (url: string, name: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(name);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  const toggleRateParity = (channelName: string) => {
    setChannelList(prev => prev.map(c => {
      if (c.channelName === channelName) {
        return { ...c, rateParityEnabled: !c.rateParityEnabled };
      }
      return c;
    }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
              Channel Manager Hub
            </span>
            <span className="text-xs text-slate-400">• Multi-Platform Real-Time Sync</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-['Outfit'] mt-1">
            OTA Channel Integrations & Calendar Sync
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Prevent double-bookings with sub-second calendar synchronization between your direct booking engine, Airbnb, VRBO, and Booking.com.
          </p>
        </div>

        <div>
          <button
            onClick={handleSyncAll}
            disabled={isSyncingAll}
            className="px-5 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition flex items-center space-x-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncingAll ? 'animate-spin' : ''}`} />
            <span>{isSyncingAll ? 'Synchronizing Channels...' : 'Sync All Channels Now'}</span>
          </button>
        </div>
      </div>

      {/* Sync Status Banner */}
      {syncStatusMsg && (
        <div className="p-4 rounded-2xl bg-teal-50 border border-teal-300 text-teal-950 flex items-center space-x-3 text-xs font-bold animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
          <span>{syncStatusMsg}</span>
        </div>
      )}

      {/* Channel Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {channelList.map((channel) => (
          <div
            key={channel.channelName}
            className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="font-bold text-base text-slate-900 font-['Outfit']">
                  {channel.channelName}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center space-x-1 ${
                  channel.status === 'Connected'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${channel.status === 'Connected' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                  <span>{channel.status}</span>
                </span>
              </div>

              <div className="py-3 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Listings Synced:</span>
                  <span className="font-bold text-slate-900">{channel.syncedListingsCount} of {properties.length}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Last API Sync:</span>
                  <span className="font-medium text-slate-900">{channel.lastSyncedAt}</span>
                </div>
                <div className="flex justify-between text-slate-600 items-center">
                  <span>Fee Parity Markup:</span>
                  <button
                    onClick={() => toggleRateParity(channel.channelName)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      channel.rateParityEnabled ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {channel.rateParityEnabled ? '+14% Active' : 'Disabled'}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <button
                onClick={() => copyUrl(channel.iCalExportUrl, channel.channelName)}
                className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 flex items-center justify-center space-x-1.5 transition cursor-pointer"
              >
                <Link className="w-3.5 h-3.5 text-teal-600" />
                <span>{copiedUrl === channel.channelName ? 'iCal URL Copied!' : 'Copy iCal Sync URL'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Unified Multi-Channel Calendar Matrix */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
          <div>
            <h3 className="font-bold text-base text-slate-900 font-['Outfit'] flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-teal-600" />
              <span>Unified Multi-Platform Booking Matrix</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Visualizes which channel booked each Ocean City property in real-time.
            </p>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-md bg-teal-600"></span>
              <span className="text-slate-700">Direct OC Rental Pro</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-md bg-[#cf7166]"></span>
              <span className="text-slate-700">Airbnb</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-md bg-blue-600"></span>
              <span className="text-slate-700">VRBO</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded-md bg-slate-600"></span>
              <span className="text-slate-700">Owner Block</span>
            </span>
          </div>
        </div>

        {/* Matrix Timeline Rows */}
        <div className="space-y-4">
          {properties.map((prop) => {
            const propBookings = reservations.filter(r => r.propertyId === prop.id);
            return (
              <div key={prop.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">{prop.title}</h4>
                    <span className="text-[11px] text-slate-500">{prop.neighborhood}</span>
                  </div>
                  <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
                    {propBookings.length} Active Bookings
                  </span>
                </div>

                {/* Timeline visual bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {propBookings.map((b) => (
                    <div
                      key={b.id}
                      className={`p-3 rounded-xl text-white shadow-xs text-xs flex flex-col justify-between ${
                        b.channel === 'Direct Website'
                          ? 'bg-teal-700'
                          : b.channel === 'Airbnb'
                          ? 'bg-[#cf7166]'
                          : 'bg-blue-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-white/80">
                          <span className="font-bold">{b.channel}</span>
                          <span className="font-mono">{b.id}</span>
                        </div>
                        <p className="font-bold text-white text-xs mt-1">{b.guestName}</p>
                      </div>
                      <div className="mt-2 text-[10px] text-white/90 font-medium">
                        {b.checkInDate} → {b.checkOutDate} ({b.nightsCount} nights)
                      </div>
                    </div>
                  ))}

                  {/* Simulated available slot */}
                  <div className="p-3 rounded-xl border border-dashed border-slate-300 bg-white/70 text-xs flex flex-col justify-center items-center text-slate-400">
                    <span className="font-semibold text-slate-600 text-xs">Available for Direct Guests</span>
                    <span className="text-[10px]">Open on all 4 synced platforms</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </div>

    </div>
  );
};
