import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building2, 
  DollarSign, 
  TrendingUp, 
  Calendar, 
  CheckCircle, 
  AlertCircle, 
  Plus, 
  Download, 
  Lock, 
  Sparkles, 
  Users, 
  Star, 
  Wrench, 
  ArrowUpRight,
  ShieldCheck,
  Check,
  Compass,
  MessageSquare,
  CornerDownRight,
  Send,
  Eye,
  FileText,
  FolderOpen,
  Video,
  ExternalLink,
  RefreshCw,
  Loader2
} from 'lucide-react';
import { Property, BookingReservation, OwnerMetric, ReviewItem, UserProfile } from '../../types';
import { useGoogleWorkspace } from '../../context/GoogleWorkspaceContext';
import { GoogleSignInButton } from '../Workspace/GoogleSignInButton';
import {
  ensureUnitDriveFolder,
  findOrCreateUnitCalendar,
  shareCalendarWithOwner,
  syncReservationToCalendar,
  listCalendarEvents,
  createOwnerContractDoc,
  fetchGoogleDocContent,
  findContractsInDrive,
  createGoogleMeetSpace,
  CalendarEventItem,
} from '../../services/googleWorkspaceService';

interface OwnerOverviewProps {
  properties: Property[];
  reservations: BookingReservation[];
  metrics: OwnerMetric;
  onOpenAppraisal: () => void;
  onBlockDates: (propertyId: string, startDate: string, endDate: string) => void;
  currentUser: UserProfile;
  reviews: ReviewItem[];
  onOwnerReply: (reviewId: string, replyText: string) => void;
  onOpenVirtualTour: (property: Property) => void;
  onOpenWorkspaceSection?: (section: 'sheets' | 'calendar' | 'drive' | 'tasks_gmail' | 'docs' | 'meet') => void;
}

export const OwnerOverview: React.FC<OwnerOverviewProps> = ({
  properties,
  reservations,
  metrics,
  onOpenAppraisal,
  onBlockDates,
  currentUser,
  reviews,
  onOwnerReply,
  onOpenVirtualTour,
  onOpenWorkspaceSection
}) => {
  // If owner, filter to their assigned properties; if admin, show all
  const hostProperties = currentUser.role === 'owner' && currentUser.assignedPropertyIds
    ? properties.filter(p => currentUser.assignedPropertyIds?.includes(p.id))
    : properties;

  const {
    accessToken,
    needsAuth,
    isLoggingIn,
    signIn,
    handleApiError,
    requestConfirmation,
    rootDriveFolder,
    setRootDriveFolder,
    unitFolders,
    setUnitFolder,
    unitCalendars,
    setUnitCalendar,
    unitContracts,
    setUnitContract,
    addMeetSpace,
  } = useGoogleWorkspace();

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(hostProperties[0]?.id || properties[0]?.id || '');
  const [blockStart, setBlockStart] = useState('2026-09-18');
  const [blockEnd, setBlockEnd] = useState('2026-09-22');
  const [blockSuccess, setBlockSuccess] = useState(false);

  // Workspace live data for selected unit
  const [wsBusy, setWsBusy] = useState<string | null>(null);
  const [wsNotice, setWsNotice] = useState<{ type: 'success' | 'error'; text: string; url?: string; urlLabel?: string } | null>(null);
  const [contractBody, setContractBody] = useState<string | null>(null);
  const [contractTitle, setContractTitle] = useState<string | null>(null);
  const [contractLink, setContractLink] = useState<string | null>(null);
  const [unitEvents, setUnitEvents] = useState<CalendarEventItem[]>([]);
  const [loadingContract, setLoadingContract] = useState(false);

  // Review replying
  const [replyingReviewId, setReplyingReviewId] = useState<string | null>(null);
  const [ownerReplyText, setOwnerReplyText] = useState('');

  const selectedProperty = hostProperties.find(p => p.id === selectedPropertyId) || hostProperties[0] || properties[0];

  const loadContractForUnit = useCallback(async () => {
    if (!accessToken || !selectedProperty) return;
    const cached = unitContracts[selectedProperty.id];
    if (cached) {
      setContractTitle(cached.title);
      setContractLink(cached.webViewLink);
      if (cached.contentText) {
        setContractBody(cached.contentText);
        return;
      }
      setLoadingContract(true);
      try {
        const fetched = await fetchGoogleDocContent(accessToken, cached.documentId);
        setContractBody(fetched.contentText);
        setContractTitle(fetched.title);
        setContractLink(fetched.webViewLink);
      } catch (err) {
        setWsNotice({ type: 'error', text: handleApiError(err) });
      } finally {
        setLoadingContract(false);
      }
      return;
    }

    // Check Drive for an existing Management Agreement Google Doc for this unit
    setLoadingContract(true);
    try {
      const folderId = unitFolders[selectedProperty.id]?.id;
      const docs = await findContractsInDrive(accessToken, folderId);
      const match = docs.find((d) =>
        d.name.toLowerCase().includes(selectedProperty.title.toLowerCase())
      ) || docs[0];

      if (match) {
        const fetched = await fetchGoogleDocContent(accessToken, match.id);
        setContractTitle(fetched.title);
        setContractBody(fetched.contentText);
        setContractLink(fetched.webViewLink);
        setUnitContract(selectedProperty.id, {
          documentId: match.id,
          title: fetched.title,
          webViewLink: fetched.webViewLink,
          propertyId: selectedProperty.id,
          ownerName: currentUser.name,
          ownerEmail: currentUser.email,
          commissionRate: 15,
          effectiveDate: new Date().toLocaleDateString(),
          contentText: fetched.contentText,
        });
      } else {
        setContractTitle(null);
        setContractBody(null);
        setContractLink(null);
      }
    } catch {
      // Silently wait until user generates a contract
    } finally {
      setLoadingContract(false);
    }
  }, [accessToken, selectedProperty, unitContracts, unitFolders, currentUser, handleApiError, setUnitContract]);

  useEffect(() => {
    if (accessToken && selectedProperty) {
      loadContractForUnit();
      const cal = unitCalendars[selectedProperty.id];
      if (cal) {
        listCalendarEvents(accessToken, cal.id)
          .then(setUnitEvents)
          .catch(() => setUnitEvents([]));
      } else {
        setUnitEvents([]);
      }
    } else {
      setContractBody(null);
      setContractTitle(null);
      setContractLink(null);
      setUnitEvents([]);
    }
  }, [accessToken, selectedProperty, unitCalendars, loadContractForUnit]);

  const handleGenerateOwnerContract = async () => {
    if (!accessToken || !selectedProperty) return;
    const confirmed = await requestConfirmation({
      service: 'Google Docs + Drive',
      title: `Create Rental Management Contract for "${selectedProperty.title}"?`,
      description:
        'Generates a Google Docs Property Management Agreement between you and OC Rental Pro, stores it in /Rental Units/<unit name>, and displays it here in your Owner Portal.',
      details: [
        `Document: Management Agreement - ${selectedProperty.title} (${currentUser.name})`,
        `Folder: /Rental Units/${selectedProperty.title}`,
        'Standard 15% Full-Service Management terms & signature block',
      ],
      confirmLabel: 'Create Contract in Google Docs',
    });
    if (!confirmed) return;

    setWsBusy('contract');
    setWsNotice(null);
    try {
      let folder = unitFolders[selectedProperty.id];
      if (!folder) {
        const prov = await ensureUnitDriveFolder(accessToken, selectedProperty.title, rootDriveFolder?.id);
        setRootDriveFolder(prov.rootFolder);
        setUnitFolder(selectedProperty.id, prov.unitFolder);
        folder = prov.unitFolder;
      }
      const doc = await createOwnerContractDoc(accessToken, selectedProperty, currentUser, 15, folder.id);
      setUnitContract(selectedProperty.id, doc);
      setContractTitle(doc.title);
      setContractBody(doc.contentText || '');
      setContractLink(doc.webViewLink);
      setWsNotice({
        type: 'success',
        text: `Contract created in Google Docs and saved to /Rental Units/${selectedProperty.title}.`,
        url: doc.webViewLink,
        urlLabel: 'Open in Google Docs',
      });
    } catch (err) {
      setWsNotice({ type: 'error', text: handleApiError(err) });
    } finally {
      setWsBusy(null);
    }
  };

  const handleSyncSelectedUnitCalendar = async () => {
    if (!accessToken || !selectedProperty) return;
    const unitBookings = reservations.filter((r) => r.propertyId === selectedProperty.id);
    const confirmed = await requestConfirmation({
      service: 'Google Calendar',
      title: `Connect & Sync Calendar for "${selectedProperty.title}"?`,
      description:
        'Creates (or connects) a dedicated Google Calendar for this rental unit, syncs all bookings, and grants owner calendar viewing access.',
      details: [
        `Calendar: "OC Rental Pro - ${selectedProperty.title}"`,
        `Sync ${unitBookings.length} booking(s) for this unit`,
        `Share calendar read access with ${currentUser.email}`,
      ],
      confirmLabel: 'Sync Unit Google Calendar',
    });
    if (!confirmed) return;

    setWsBusy('calendar');
    setWsNotice(null);
    try {
      const cal = await findOrCreateUnitCalendar(accessToken, selectedProperty);
      setUnitCalendar(selectedProperty.id, cal);
      for (const b of unitBookings) {
        await syncReservationToCalendar(accessToken, cal.id, b);
      }
      try {
        await shareCalendarWithOwner(accessToken, cal.id, currentUser.email);
      } catch {
        // Non-fatal for demo owner emails
      }
      const events = await listCalendarEvents(accessToken, cal.id);
      setUnitEvents(events);
      setWsNotice({
        type: 'success',
        text: `Synced ${unitBookings.length} booking(s) to Google Calendar for ${selectedProperty.title}.`,
        url: cal.openUrl,
        urlLabel: 'Open Google Calendar',
      });
    } catch (err) {
      setWsNotice({ type: 'error', text: handleApiError(err) });
    } finally {
      setWsBusy(null);
    }
  };

  const handleOpenOrCreateUnitDriveFolder = async () => {
    if (!accessToken || !selectedProperty) return;
    const confirmed = await requestConfirmation({
      service: 'Google Drive',
      title: `Provision "/Rental Units/${selectedProperty.title}"?`,
      description: 'Creates or locates this rental unit folder under /Rental Units in Google Drive.',
      details: [`Path: /Rental Units/${selectedProperty.title}`],
      confirmLabel: 'Create / Open Folder',
    });
    if (!confirmed) return;

    setWsBusy('drive');
    setWsNotice(null);
    try {
      const { rootFolder, unitFolder } = await ensureUnitDriveFolder(
        accessToken,
        selectedProperty.title,
        rootDriveFolder?.id
      );
      setRootDriveFolder(rootFolder);
      setUnitFolder(selectedProperty.id, unitFolder);
      setWsNotice({
        type: 'success',
        text: `Unit folder "/Rental Units/${selectedProperty.title}" is ready.`,
        url: unitFolder.webViewLink,
        urlLabel: 'Open in Google Drive',
      });
    } catch (err) {
      setWsNotice({ type: 'error', text: handleApiError(err) });
    } finally {
      setWsBusy(null);
    }
  };

  const handleQuickOwnerMeet = async () => {
    if (!accessToken || !selectedProperty) return;
    const confirmed = await requestConfirmation({
      service: 'Google Meet',
      title: 'Start Google Meet with OC Rental Pro?',
      description: `Creates a live Google Meet video link for "${selectedProperty.title}".`,
      confirmLabel: 'Create Google Meet Link',
    });
    if (!confirmed) return;

    setWsBusy('meet');
    setWsNotice(null);
    try {
      const space = await createGoogleMeetSpace(accessToken, {
        topic: `Owner Check-In: ${selectedProperty.title}`,
        unitName: selectedProperty.title,
      });
      addMeetSpace(space);
      setWsNotice({
        type: 'success',
        text: `Google Meet ready (${space.meetingCode}).`,
        url: space.meetingUri,
        urlLabel: 'Join Google Meet',
      });
    } catch (err) {
      setWsNotice({ type: 'error', text: handleApiError(err) });
    } finally {
      setWsBusy(null);
    }
  };

  const handleOwnerBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPropertyId) return;
    onBlockDates(selectedPropertyId, blockStart, blockEnd);
    setBlockSuccess(true);
    setTimeout(() => setBlockSuccess(false), 3500);
  };

  const handleSendHostResponse = (reviewId: string) => {
    if (!ownerReplyText.trim()) return;
    onOwnerReply(reviewId, ownerReplyText.trim());
    setReplyingReviewId(null);
    setOwnerReplyText('');
  };

  // Reviews for properties owned by this user
  const hostPropertyIds = hostProperties.map(p => p.id);
  const ownerReviews = reviews.filter(r => hostPropertyIds.includes(r.propertyId) && r.moderationStatus === 'approved');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fadeIn">
      
      {/* Top Welcome & KPI Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-sky-100">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-900 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
              Host Portfolio Command
            </span>
            <span className="text-xs text-slate-400">• Welcome, {currentUser.name}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-sky-950 font-['Outfit'] mt-1">
            Ocean City Owner Dashboard
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Live revenue pacing, automated turnover scheduling, multi-channel calendar sync, 3D showcases, and guest review responses.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={onOpenAppraisal}
            className="px-4 py-2.5 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Add Property / Appraisal</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Gross Revenue YTD */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-sky-100 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-800/80 uppercase tracking-wider">Gross Rental Income</span>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-700">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-sky-950 font-['Outfit']">
              ${metrics.totalRevenueYTD.toLocaleString()}
            </span>
            <div className="flex items-center space-x-1 text-emerald-600 text-xs font-semibold mt-1">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>+24.8% vs last season</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Projected Year-End: ${metrics.projectedRevenue.toLocaleString()}</p>
        </div>

        {/* Occupancy Rate */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-sky-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-800/80 uppercase tracking-wider">Summer Occupancy</span>
            <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-sky-950 font-['Outfit']">
              {metrics.occupancyRate}%
            </span>
            <div className="flex items-center space-x-1 text-emerald-600 text-xs font-semibold mt-1">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>+9.2% above OC Market Average</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">White Marlin Open week: 100% booked</p>
        </div>

        {/* Average Daily Rate & RevPAR */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Average Daily Rate (ADR)</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900 font-['Outfit']">
              ${metrics.averageDailyRate}
            </span>
            <div className="text-slate-600 text-xs font-medium mt-1">
              RevPAR: <span className="font-bold text-slate-900">${metrics.revenuePerAvailableRoom}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Powered by Ocean City Dynamic Pricing</p>
        </div>

        {/* Upcoming Owner Payout */}
        <div className="bg-sky-950 text-white p-5 rounded-2xl shadow-md border border-sky-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">Next Direct Deposit</span>
            <div className="p-1.5 rounded-lg bg-teal-500/20 text-teal-300">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-white font-['Outfit']">
              ${metrics.upcomingPayout.toLocaleString()}
            </span>
            <p className="text-xs text-slate-300 mt-1">
              Scheduled: <span className="text-teal-300 font-bold">{metrics.nextPayoutDate}</span>
            </p>
          </div>
          <p className="text-[10px] text-slate-400 mt-2">Net of OC Rental Pro 15% full-service fee</p>
        </div>

      </div>

      {/* Main Two-Column Section: Property Manager & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Properties Status & Owner Actions */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Managed Properties Cards with 3D Tour Launcher */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-slate-900 font-['Outfit'] flex items-center space-x-2">
                  <Building2 className="w-4 h-4 text-teal-600" />
                  <span>Your Managed Ocean City Properties ({hostProperties.length})</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Synchronized across direct website, Airbnb, and VRBO
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                Live 2-Way Sync
              </span>
            </div>

            <div className="space-y-3 mt-4">
              {hostProperties.map((prop) => {
                const isSelected = prop.id === selectedPropertyId;
                return (
                  <div
                    key={prop.id}
                    onClick={() => setSelectedPropertyId(prop.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50/40 shadow-sm ring-1 ring-teal-500'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center space-x-3.5">
                      <img
                        src={prop.featuredImage}
                        alt={prop.title}
                        className="w-16 h-14 object-cover rounded-xl shrink-0"
                      />
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-bold text-sm text-slate-900 line-clamp-1">{prop.title}</h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Active
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{prop.streetAddress}</p>
                        <div className="flex items-center space-x-3 text-xs text-slate-600 mt-1">
                          <span>{prop.bedrooms} Bed / {prop.bathrooms} Bath</span>
                          <span>•</span>
                          <span className="text-teal-700 font-semibold">${prop.summerPrice}/nt peak</span>
                          <span>•</span>
                          <span className="text-slate-400 font-mono text-[11px]">{prop.rentalLicense}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenVirtualTour(prop);
                        }}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-teal-600 text-white font-bold text-xs rounded-xl shadow transition flex items-center space-x-1 cursor-pointer"
                        title="View 3D Virtual Tour"
                      >
                        <Compass className="w-3.5 h-3.5 text-teal-400" />
                        <span>3D Tour</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Google Workspace Owner Suite: Rental Contract (Google Docs) & Unit Calendar */}
          {selectedProperty && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-sky-200 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-sky-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                    Google Workspace • Selected Unit
                  </span>
                  <h3 className="font-bold text-base text-sky-950 font-['Outfit'] flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-sky-700" />
                    <span>Rental Management Contract &amp; Unit Calendar</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedProperty.title} — Google Docs agreement, shared booking calendar &amp; /Rental Units folder
                  </p>
                </div>

                {!needsAuth && accessToken && (
                  <div className="flex flex-wrap items-center gap-2">
                    {unitFolders[selectedProperty.id] ? (
                      <a
                        href={unitFolders[selectedProperty.id].webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs inline-flex items-center space-x-1.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-sky-700" />
                        <span>Drive Folder</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        onClick={handleOpenOrCreateUnitDriveFolder}
                        disabled={wsBusy === 'drive'}
                        className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs inline-flex items-center space-x-1.5 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-sky-700" />
                        <span>{wsBusy === 'drive' ? 'Creating...' : 'Unit Drive Folder'}</span>
                      </button>
                    )}

                    <button
                      onClick={handleQuickOwnerMeet}
                      disabled={wsBusy === 'meet'}
                      className="px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs inline-flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>{wsBusy === 'meet' ? 'Starting...' : 'Google Meet'}</span>
                    </button>
                  </div>
                )}
              </div>

              {wsNotice && (
                <div
                  className={`p-3 rounded-2xl text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
                    wsNotice.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-[#fbf1ef] border-[#f2d1cb] text-[#8e3c33]'
                  }`}
                >
                  <span>{wsNotice.text}</span>
                  {wsNotice.url && (
                    <a
                      href={wsNotice.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 text-sky-800 font-bold underline shrink-0"
                    >
                      <span>{wsNotice.urlLabel || 'Open'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {needsAuth || !accessToken ? (
                <div className="p-6 rounded-2xl bg-sky-50/60 border border-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-bold text-sm text-sky-950">
                      Sign in with Google to view your Management Contract &amp; Unit Calendar
                    </p>
                    <p className="text-xs text-slate-600">
                      Access your Google Docs rental contract, view live bookings on your unit&apos;s Google Calendar, and open <code className="bg-white px-1 rounded">/Rental Units/{selectedProperty.title}</code>.
                    </p>
                  </div>
                  <div className="shrink-0">
                    <GoogleSignInButton onClick={signIn} loading={isLoggingIn} compact />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  {/* Google Docs Contract Panel */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center space-x-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          <span>Google Docs Rental Contract</span>
                        </span>
                        {contractLink && (
                          <a
                            href={contractLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold text-sky-700 hover:underline inline-flex items-center space-x-1"
                          >
                            <span>Open Doc</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {loadingContract ? (
                        <div className="py-6 flex items-center justify-center space-x-2 text-xs text-slate-500">
                          <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                          <span>Loading contract from Google Docs...</span>
                        </div>
                      ) : contractBody ? (
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-sky-950">{contractTitle}</p>
                          <div className="bg-white border border-slate-200 rounded-xl p-3.5 max-h-56 overflow-y-auto font-serif text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {contractBody}
                          </div>
                        </div>
                      ) : (
                        <div className="py-5 text-xs text-slate-500 space-y-3">
                          <p>
                            No Google Docs Management Agreement found yet for <strong>{selectedProperty.title}</strong>.
                          </p>
                          <button
                            onClick={handleGenerateOwnerContract}
                            disabled={wsBusy === 'contract'}
                            className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition inline-flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {wsBusy === 'contract' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileText className="w-3.5 h-3.5" />
                            )}
                            <span>Generate Management Contract (Google Docs)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Per-Unit Google Calendar Bookings Panel */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-3">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800 flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Unit Google Calendar Bookings</span>
                        </span>
                        {unitCalendars[selectedProperty.id] && (
                          <a
                            href={unitCalendars[selectedProperty.id].openUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold text-sky-700 hover:underline inline-flex items-center space-x-1"
                          >
                            <span>Open Calendar</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {unitCalendars[selectedProperty.id] ? (
                        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                          {unitEvents.length > 0 ? (
                            unitEvents.map((ev) => (
                              <div
                                key={ev.id}
                                className="p-2.5 bg-white rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-sky-950 truncate">{ev.summary}</p>
                                  <p className="text-[10px] text-slate-500">
                                    {(ev.start.dateTime || ev.start.date || '').slice(0, 10)} → {(ev.end.dateTime || ev.end.date || '').slice(0, 10)}
                                  </p>
                                </div>
                                {ev.htmlLink && (
                                  <a
                                    href={ev.htmlLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[10px] font-bold text-sky-700 shrink-0"
                                  >
                                    View
                                  </a>
                                )}
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500 py-3">
                              Calendar connected. Click Sync Bookings below to populate reservations.
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 py-3">
                          Connect this unit&apos;s dedicated Google Calendar so all bookings appear automatically and stay accessible to the owner.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                      <button
                        onClick={handleSyncSelectedUnitCalendar}
                        disabled={wsBusy === 'calendar'}
                        className="px-3.5 py-2 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl transition inline-flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {wsBusy === 'calendar' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>Sync Unit Bookings to Calendar</span>
                      </button>

                      {onOpenWorkspaceSection && (
                        <button
                          onClick={() => onOpenWorkspaceSection('tasks_gmail')}
                          className="px-3 py-2 bg-white hover:bg-sky-50 text-sky-900 border border-sky-200 font-bold text-xs rounded-xl transition cursor-pointer"
                        >
                          Cleaning / Maintenance Tasks →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Guest Reviews & Host Responses Section */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-slate-900 font-['Outfit'] flex items-center space-x-2">
                  <MessageSquare className="w-4 h-4 text-teal-600" />
                  <span>Guest Reviews & Host Responses ({ownerReviews.length})</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Engage directly with your guests by posting official public host responses.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {ownerReviews.map((rev) => (
                <div key={rev.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900">{rev.guestName}</span>
                      <span className="text-slate-400 ml-1.5">({rev.guestOrigin})</span>
                      <span className="text-teal-700 font-medium ml-2">• {rev.propertyTitle}</span>
                    </div>
                    <div className="flex text-amber-400">
                      {Array.from({ length: rev.rating }, (_, i) => (
                        <Star key={i} className="w-3 h-3 fill-amber-400" />
                      ))}
                    </div>
                  </div>

                  <p className="text-slate-700 italic bg-white p-2.5 rounded-xl border border-slate-200">
                    "{rev.comment}"
                  </p>

                  {/* Existing Owner Response */}
                  {rev.ownerResponse ? (
                    <div className="p-3 bg-teal-50/70 rounded-xl border-l-4 border-teal-500 text-xs space-y-0.5">
                      <span className="font-bold text-teal-900 flex items-center space-x-1">
                        <CornerDownRight className="w-3.5 h-3.5" />
                        <span>Your Host Response ({rev.ownerResponse.respondedAt}):</span>
                      </span>
                      <p className="text-teal-950 pl-4">{rev.ownerResponse.text}</p>
                    </div>
                  ) : (
                    // Reply Box
                    <div>
                      {replyingReviewId === rev.id ? (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={3}
                            value={ownerReplyText}
                            onChange={(e) => setOwnerReplyText(e.target.value)}
                            placeholder="Write a public response thanking the guest or addressing feedback..."
                            className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500"
                          />
                          <div className="flex justify-end space-x-2">
                            <button
                              onClick={() => {
                                setReplyingReviewId(null);
                                setOwnerReplyText('');
                              }}
                              className="px-3 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg text-xs"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleSendHostResponse(rev.id)}
                              className="px-4 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-lg text-xs flex items-center space-x-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>Publish Response</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setReplyingReviewId(rev.id)}
                          className="text-xs text-teal-700 hover:text-teal-900 font-bold flex items-center space-x-1 pt-1 cursor-pointer"
                        >
                          <CornerDownRight className="w-3.5 h-3.5" />
                          <span>Respond to this review</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Owner Calendar Block & Maintenance Schedule */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Owner Stay Blocker */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-md border border-slate-800">
            <div className="flex items-center space-x-2 mb-2">
              <Lock className="w-4 h-4 text-teal-400" />
              <h3 className="font-bold text-sm font-['Outfit'] text-white">
                Block Dates for Personal Stay
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Reserving your Ocean City property for yourself or family? Blocking dates automatically turns off availability across Airbnb, VRBO, and direct bookings instantly.
            </p>

            <form onSubmit={handleOwnerBlock} className="mt-4 space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-teal-400 block mb-1">
                  Target Property
                </label>
                <select
                  value={selectedPropertyId}
                  onChange={(e) => setSelectedPropertyId(e.target.value)}
                  className="w-full bg-slate-800 text-white text-xs font-semibold px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-400 cursor-pointer"
                >
                  {hostProperties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-teal-400 block mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="w-full bg-slate-800 text-white text-xs p-2 rounded-xl border border-slate-700 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-teal-400 block mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="w-full bg-slate-800 text-white text-xs p-2 rounded-xl border border-slate-700 cursor-pointer"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-xs rounded-xl shadow transition cursor-pointer flex items-center justify-center space-x-1.5"
              >
                {blockSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-slate-950" />
                    <span>Dates Blocked on All Channels!</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-slate-950" />
                    <span>Sync Owner Block to Channels</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Operations & Housekeeping Status */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 font-['Outfit'] flex items-center space-x-2">
              <Wrench className="w-4 h-4 text-teal-600" />
              <span>Turnover & Maintenance Health</span>
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between border border-slate-100">
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="font-semibold text-slate-800">Cleanings Scheduled</span>
                </div>
                <span className="font-bold text-slate-900">{metrics.cleaningsScheduledThisWeek} Units This Week</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between border border-slate-100">
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  <span className="font-semibold text-slate-800">Open Service Tickets</span>
                </div>
                <span className="font-bold text-slate-900">{metrics.maintenanceTicketsOpen} (Balcony Lock Inspected)</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between border border-slate-100">
                <div className="flex items-center space-x-2">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="font-semibold text-slate-800">Host Rating</span>
                </div>
                <span className="font-bold text-slate-900">{metrics.guestSatisfactionRating} / 5.00</span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
              <p className="font-bold">Need off-season maintenance?</p>
              <p className="text-[11px] text-teal-800 mt-0.5">
                Our in-house Ocean City team handles winterization, HVAC filter replacements, and annual Worcester County licensing renewals.
              </p>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
