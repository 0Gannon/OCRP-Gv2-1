import React, { useState } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  PieChart, 
  Download, 
  Calendar, 
  DollarSign, 
  CheckCircle, 
  Star, 
  FileSpreadsheet, 
  Sparkles,
  ArrowUpRight,
  Printer,
  ExternalLink,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { OwnerMetric, Property, BookingReservation } from '../../types';
import { useGoogleWorkspace } from '../../context/GoogleWorkspaceContext';
import {
  ensureRentalUnitsRootFolder,
  exportOperationsToGoogleSheet,
} from '../../services/googleWorkspaceService';

interface PerformanceReportsProps {
  metrics: OwnerMetric;
  properties: Property[];
  reservations: BookingReservation[];
}

export const PerformanceReports: React.FC<PerformanceReportsProps> = ({
  metrics,
  properties,
  reservations
}) => {
  const {
    accessToken,
    needsAuth,
    signIn,
    handleApiError,
    requestConfirmation,
    rootDriveFolder,
    setRootDriveFolder,
    addSheetExport,
  } = useGoogleWorkspace();

  const [selectedYear, setSelectedYear] = useState('2026');
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [exportingSheet, setExportingSheet] = useState(false);
  const [sheetResult, setSheetResult] = useState<{ url: string; title: string } | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const monthlyRevenueData = [
    { month: 'Jan', revenue: 3200, occupancy: 28 },
    { month: 'Feb', revenue: 4100, occupancy: 32 },
    { month: 'Mar', revenue: 7800, occupancy: 52 },
    { month: 'Apr', revenue: 11200, occupancy: 61 },
    { month: 'May', revenue: 19800, occupancy: 78 },
    { month: 'Jun', revenue: 34500, occupancy: 91 },
    { month: 'Jul', revenue: 42600, occupancy: 98 },
    { month: 'Aug', revenue: 39800, occupancy: 96 },
    { month: 'Sep', revenue: 21400, occupancy: 76 },
    { month: 'Oct', revenue: 14200, occupancy: 65 },
    { month: 'Nov', revenue: 5400, occupancy: 38 },
    { month: 'Dec', revenue: 4800, occupancy: 34 },
  ];

  const maxMonthRev = Math.max(...monthlyRevenueData.map(d => d.revenue));

  const handleExportStatement = () => {
    setDownloadSuccess(true);
    setTimeout(() => {
      setDownloadSuccess(false);
      window.print();
    }, 800);
  };

  const handleExportGoogleSheets = async () => {
    setSheetError(null);
    let token = accessToken;
    if (needsAuth || !token) {
      token = await signIn();
      if (!token) return;
    }

    const confirmed = await requestConfirmation({
      service: 'Google Sheets',
      title: 'Export Check-Ins, Guest Info & Metrics to Google Sheets?',
      description:
        'Creates a live multi-tab Google Spreadsheet with check-ins, check-outs, guest details, and your Ocean City performance metrics.',
      details: [
        `Export ${reservations.length} reservation(s) (check-ins, check-outs, door PINs & guest details)`,
        `Export ${selectedYear} revenue, occupancy (${metrics.occupancyRate}%), ADR ($${metrics.averageDailyRate}), and payout metrics`,
        'Save spreadsheet in your Google Drive "/Rental Units" folder',
      ],
      confirmLabel: 'Export to Google Sheets',
    });
    if (!confirmed) return;

    setExportingSheet(true);
    try {
      let folderId = rootDriveFolder?.id;
      if (!folderId) {
        const root = await ensureRentalUnitsRootFolder(token);
        setRootDriveFolder(root);
        folderId = root.id;
      }

      const res = await exportOperationsToGoogleSheet(token, reservations, metrics, properties, {
        includeCheckInsOuts: true,
        includeGuestInfo: true,
        includeMetrics: true,
        includeUnitSummary: true,
        folderId,
      });
      addSheetExport(res);
      setSheetResult({ url: res.spreadsheetUrl, title: res.title });
    } catch (err) {
      setSheetError(handleApiError(err));
    } finally {
      setExportingSheet(false);
    }
  };

  // Financial Statement calculations
  const grossIncome = metrics.totalRevenueYTD;
  const managementFee = grossIncome * 0.15;
  const cleaningExpenses = 12400;
  const maintenanceExpenses = 2150;
  const netOwnerProfit = grossIncome - managementFee - cleaningExpenses - maintenanceExpenses;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-900 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
              Executive Analytics
            </span>
            <span className="text-xs text-slate-400">• Performance & Payout Reports</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-['Outfit'] mt-1">
            Rental Performance & Financial Reporting
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Comprehensive audit-ready financial statements, Google Sheets exports, channel breakdowns, and seasonal occupancy heatmaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportGoogleSheets}
            disabled={exportingSheet}
            className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
          >
            {exportingSheet ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            )}
            <span>{exportingSheet ? 'Exporting Sheet...' : 'Export to Google Sheets'}</span>
          </button>

          <button
            onClick={handleExportStatement}
            className="px-4 py-2.5 bg-sky-950 hover:bg-sky-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-sky-300" />
            <span>{downloadSuccess ? 'Preparing Document...' : 'Export Statement (PDF)'}</span>
          </button>
        </div>
      </div>

      {sheetResult && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900 font-semibold">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Exported check-ins, check-outs, guest info &amp; metrics to &quot;{sheetResult.title}&quot;.</span>
          </div>
          <a
            href={sheetResult.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shrink-0"
          >
            <span>Open in Google Sheets</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {sheetError && (
        <div className="p-4 rounded-2xl bg-[#fbf1ef] border border-[#f2d1cb] flex items-center space-x-2 text-xs text-[#8e3c33] font-semibold">
          <AlertCircle className="w-4 h-4 text-[#b8594e] shrink-0" />
          <span>{sheetError}</span>
        </div>
      )}

      {/* Monthly Revenue Bar Chart & Trends */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
          <div>
            <h3 className="font-bold text-base text-slate-900 font-['Outfit'] flex items-center space-x-2">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              <span>Ocean City Monthly Revenue Distribution ({selectedYear})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Reflects the summer beach season bell-curve and fall shoulder event peaks (Sunfest & Cruisin' OC).
            </p>
          </div>

          <div className="flex items-center space-x-2 text-xs">
            <span className="text-slate-500">Year:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-1 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-900"
            >
              <option value="2026">2026 (Current Season)</option>
              <option value="2025">2025 (Historical)</option>
            </select>
          </div>
        </div>

        {/* Custom Visual Bar Chart */}
        <div className="pt-4">
          <div className="grid grid-cols-12 gap-1.5 sm:gap-3 items-end h-64 border-b border-slate-200 pb-2">
            {monthlyRevenueData.map((d) => {
              const heightPct = Math.round((d.revenue / maxMonthRev) * 100);
              const isPeak = d.month === 'Jul' || d.month === 'Aug';
              return (
                <div key={d.month} className="flex flex-col items-center h-full justify-end group">
                  <div className="text-[10px] text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity mb-1 font-mono">
                    ${(d.revenue / 1000).toFixed(1)}k
                  </div>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-lg transition-all duration-500 relative cursor-pointer ${
                      isPeak
                        ? 'bg-sky-600 group-hover:bg-sky-500 shadow-sm'
                        : 'bg-slate-700/80 group-hover:bg-sky-600'
                    }`}
                  >
                    {isPeak && (
                      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] bg-slate-900 text-sky-200 font-bold px-1 rounded hidden sm:inline">
                        PEAK
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-slate-700 mt-2">{d.month}</span>
                  <span className="text-[9px] text-slate-400">{d.occupancy}%</span>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-xs text-slate-500 pt-3">
            <span>Occupancy percentages displayed beneath each month</span>
            <span className="font-semibold text-sky-800">Peak Gross: $42,600 (July)</span>
          </div>
        </div>
      </div>

      {/* Grid: Channel Distribution & Owner Financial Statement */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Channel Share & Property Ranking */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Channel Share */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 font-['Outfit'] uppercase tracking-wider flex items-center space-x-2">
              <PieChart className="w-4 h-4 text-sky-700" />
              <span>Channel Revenue Distribution</span>
            </h3>

            <div className="space-y-3 pt-2">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-sky-800">OC Rental Pro Direct (0% OTA Fee)</span>
                  <span className="text-slate-900">42% ($62,430)</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-700 rounded-full" style={{ width: '42%' }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-[#b8594e]">Airbnb (Synced via API)</span>
                  <span className="text-slate-900">34% ($50,540)</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#cf7166] rounded-full" style={{ width: '34%' }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-blue-700">VRBO & Expedia</span>
                  <span className="text-slate-900">24% ($35,680)</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: '24%' }}></div>
                </div>
              </div>
            </div>

            <div className="p-3 bg-teal-50 rounded-2xl border border-teal-200 text-xs text-teal-900 mt-4">
              <span className="font-bold block">Direct Booking Surge:</span>
              <p className="text-[11px] text-teal-800 mt-0.5">
                Our direct booking engine drove 42% of revenue with zero commission markups, saving you and your guests over $14,000 in OTA platform service fees.
              </p>
            </div>
          </div>

          {/* Top Revenue Driving Property */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Top Yielding Ocean City Units
            </h4>
            <div className="space-y-3">
              {properties.slice(0, 3).map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-xl">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-400">#{idx + 1}</span>
                    <span className="font-bold text-slate-800 truncate max-w-[160px]">{p.title}</span>
                  </div>
                  <span className="font-mono font-bold text-teal-700">
                    ${(idx === 0 ? 46200 : idx === 1 ? 38400 : 31200).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Audit-Ready Monthly Owner Statement */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-slate-200 space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-teal-600">
                  Monthly Owner Statement
                </span>
                <h3 className="text-xl font-black text-slate-900 font-['Outfit'] mt-0.5">
                  Financial Payout Reconciliation
                </h3>
                <p className="text-xs text-slate-400">Period: Year-to-Date 2026 • Issued: Oct 19, 2026</p>
              </div>

              <div className="text-right">
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                  Status: Reconciled
                </span>
                <p className="text-[10px] text-slate-400 mt-1">Direct Deposit to Host Checking</p>
              </div>
            </div>

            {/* Financial Ledger Items */}
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="font-semibold text-slate-800">Total Gross Rental Revenue</span>
                <span className="font-bold text-slate-900">${grossIncome.toLocaleString()}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
                <span className="flex items-center space-x-1.5">
                  <span>OC Rental Pro Management Fee (15% Full Service)</span>
                </span>
                <span className="font-mono font-medium text-[#b8594e]">-${managementFee.toLocaleString()}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
                <span>Turnover Housekeeping & Linen Laundering</span>
                <span className="font-mono font-medium text-[#b8594e]">-${cleaningExpenses.toLocaleString()}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
                <span>Preventative Maintenance & Smart Lock Batteries</span>
                <span className="font-mono font-medium text-[#b8594e]">-${maintenanceExpenses.toLocaleString()}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100 text-teal-700 font-medium">
                <span>Add-on Package Net Commission (Linens & Beach Gear)</span>
                <span className="font-mono">+${(3420).toLocaleString()}</span>
              </div>

              {/* Net Payout */}
              <div className="pt-4 border-t-2 border-slate-900 flex justify-between items-baseline">
                <div>
                  <span className="text-base font-extrabold text-slate-950">Net Host Earnings Deposited</span>
                  <p className="text-[10px] text-slate-400">Directly transferred to routing ending in ••8291</p>
                </div>
                <span className="text-3xl font-black text-emerald-700 font-['Outfit']">
                  ${(netOwnerProfit + 3420).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Action Row */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-2 justify-end">
              <button
                onClick={handleExportStatement}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Statement</span>
              </button>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
};
