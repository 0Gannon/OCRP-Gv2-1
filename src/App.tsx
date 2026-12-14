/**
 * OC Rental Pro - Ocean City, MD Property Management & Direct Booking Engine
 * Complete full-stack experience featuring:
 * - User Role & Permissions System: Guests, Property Owners, Administrators
 * - Review & Rating System with Admin Moderation Queue & Owner Responses
 * - 3D Virtual Tour & Showcase Viewer (compatible with Matterport, Kuula, 360 panoramas)
 * - Context-Aware AI Support Agent with Multi-Turn Conversation Memory (Gemini 3.8 Flash)
 * - Direct Guest Booking Engine with dynamic rate quotes & upgrades
 * - Secure Payment Processing System (Card, Apple Pay, Google Pay)
 * - Owner Dashboard for Local Ocean City Hosts
 * - Dynamic Pricing Engine & Seasonal Revenue Maximizer
 * - Multi-Channel Real-Time Calendar Sync (Airbnb, VRBO, Booking.com)
 * - Performance Analytics & Audit-Ready Financial Statements
 */

import React, { useState } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { SearchHero } from './components/BookingEngine/SearchHero';
import { PropertyCard } from './components/BookingEngine/PropertyCard';
import { PropertyDetailsModal } from './components/BookingEngine/PropertyDetailsModal';
import { CheckoutModal } from './components/BookingEngine/CheckoutModal';
import { BookingSuccessModal, BookingAutomationSummary } from './components/BookingEngine/BookingSuccessModal';
import { GuestLookup } from './components/GuestPortal/GuestLookup';
import { OwnerOverview } from './components/OwnerDashboard/OwnerOverview';
import { AutomationRules } from './components/Communication/AutomationRules';
import { DynamicPricingCalculator } from './components/PricingEngine/DynamicPricingCalculator';
import { ChannelManager } from './components/ChannelSync/ChannelManager';
import { PerformanceReports } from './components/Analytics/PerformanceReports';
import { RentalAppraisalModal } from './components/HostOnboarding/RentalAppraisalModal';
import { VirtualTourModal } from './components/VirtualTour/VirtualTourModal';
import { ReviewModal } from './components/Reviews/ReviewModal';
import { AdminPanel } from './components/Admin/AdminPanel';
import { SupportChatbot } from './components/Chatbot/SupportChatbot';
import { Footer } from './components/Footer';
import { GoogleWorkspaceProvider, useGoogleWorkspace } from './context/GoogleWorkspaceContext';
import { OpsProvider, useOps } from './context/OpsContext';
import { WorkspaceHub, WorkspaceSection } from './components/Workspace/WorkspaceHub';
import { OperationsStudio } from './components/Operations/OperationsStudio';
import { StaffPortal } from './components/StaffPortal/StaffPortal';
import { opsApi } from './services/opsService';
import {
  findOrCreateUnitCalendar,
  shareCalendarWithOwner,
  syncReservationToCalendar,
} from './services/googleWorkspaceService';

import { 
  INITIAL_PROPERTIES, 
  INITIAL_RESERVATIONS, 
  INITIAL_MESSAGE_RULES, 
  INITIAL_CHANNEL_SYNCS, 
  INITIAL_OWNER_METRICS,
  INITIAL_REVIEWS,
  INITIAL_USERS 
} from './data/mockData';
import { 
  Property, 
  BookingReservation, 
  PropertyLocation, 
  AutomatedMessageRule, 
  UserProfile, 
  ReviewItem 
} from './types';
import { 
  ShieldCheck, 
  Sparkles, 
  Star, 
  CheckCircle2, 
  Waves, 
  Clock, 
  DollarSign, 
  PlusCircle, 
  HelpCircle,
  Building2,
  Calendar,
  Lock,
  Compass,
  ShieldAlert
} from 'lucide-react';

function AppContent() {
  const {
    accessToken,
    needsAuth,
    requestConfirmation,
    unitCalendars,
    setUnitCalendar,
    handleApiError,
  } = useGoogleWorkspace();
  const { opsToken, refreshOpsState } = useOps();

  // User Authentication & Role State
  const [users, setUsers] = useState<UserProfile[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserProfile>(INITIAL_USERS[0]); // Starts as Guest 'Alex Morgan'

  // Navigation
  const [activeTab, setActiveTab] = useState<ActiveTab>('booking');
  const [workspaceSection, setWorkspaceSection] = useState<WorkspaceSection>('sheets');
  const [calendarSyncBanner, setCalendarSyncBanner] = useState<string | null>(null);
  const [bookingAutomationSummary, setBookingAutomationSummary] =
    useState<BookingAutomationSummary | null>(null);
  
  // Domain State
  const [properties, setProperties] = useState<Property[]>(INITIAL_PROPERTIES);
  const [reservations, setReservations] = useState<BookingReservation[]>(INITIAL_RESERVATIONS);
  const [reviews, setReviews] = useState<ReviewItem[]>(INITIAL_REVIEWS);
  const [messageRules, setMessageRules] = useState<AutomatedMessageRule[]>(INITIAL_MESSAGE_RULES);
  const [channels] = useState(INITIAL_CHANNEL_SYNCS);
  const [metrics, setMetrics] = useState(INITIAL_OWNER_METRICS);

  // Search & Filter State
  const [locationFilter, setLocationFilter] = useState<PropertyLocation>('All Ocean City');
  const [checkInDate, setCheckInDate] = useState('2026-07-11');
  const [checkOutDate, setCheckOutDate] = useState('2026-07-18');
  const [guestsCount, setGuestsCount] = useState(6);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);

  // Modals State
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [checkoutData, setCheckoutData] = useState<any | null>(null);
  const [confirmedReservation, setConfirmedReservation] = useState<BookingReservation | null>(null);
  const [isAppraisalOpen, setIsAppraisalOpen] = useState(false);
  const [virtualTourProperty, setVirtualTourProperty] = useState<Property | null>(null);
  const [reviewModalProperty, setReviewModalProperty] = useState<Property | null>(null);

  // Sync a newly created booking or owner block into the rental unit's dedicated Google Calendar
  const syncBookingToUnitGoogleCalendar = async (res: BookingReservation) => {
    if (needsAuth || !accessToken) return;
    const prop = properties.find((p) => p.id === res.propertyId);
    if (!prop) return;
    const owner = users.find((u) => u.id === prop.ownerId);

    const confirmed = await requestConfirmation({
      service: 'Google Calendar',
      title: `Sync Booking ${res.id} to Unit Google Calendar?`,
      description: `Automatically add this booking to "${prop.title}"'s dedicated Google Calendar so the property owner can see it immediately.`,
      details: [
        `Unit Calendar: OC Rental Pro - ${prop.title}`,
        `Guest: ${res.guestName} (${res.checkInDate} to ${res.checkOutDate})`,
        ...(owner?.email ? [`Owner Access: ${owner.email}`] : []),
      ],
      confirmLabel: 'Add to Unit Google Calendar',
    });
    if (!confirmed) return;

    try {
      let cal = unitCalendars[prop.id];
      if (!cal) {
        cal = await findOrCreateUnitCalendar(accessToken, prop);
        setUnitCalendar(prop.id, cal);
        if (owner?.email) {
          try {
            await shareCalendarWithOwner(accessToken, cal.id, owner.email);
          } catch {
            // Non-fatal for demo owner emails
          }
        }
      }
      await syncReservationToCalendar(accessToken, cal.id, res);
      setCalendarSyncBanner(`Synced booking ${res.id} to Google Calendar "OC Rental Pro - ${prop.title}".`);
      setTimeout(() => setCalendarSyncBanner(null), 6000);
    } catch (err) {
      handleApiError(err);
    }
  };

  // Filter properties logic (only active properties for guests)
  const filteredProperties = properties.filter((prop) => {
    if (currentUser.role === 'guest' && !prop.isActive) return false;
    if (locationFilter !== 'All Ocean City' && prop.location !== locationFilter) return false;
    if (prop.maxGuests < guestsCount) return false;

    for (const amenity of selectedAmenities) {
      if (amenity === 'Direct Oceanfront' && !prop.viewType.includes('Oceanfront')) return false;
      if (amenity === 'Pet Friendly' && !prop.isPetFriendly) return false;
      if (amenity === 'Private Boat Slip' && !prop.hasBoatSlip) return false;
      if (amenity === 'Heated Outdoor Pool' && !prop.hasPool) return false;
      if (amenity === 'Elevator Building' && !prop.hasElevator) return false;
    }
    return true;
  });

  const toggleAmenity = (amenity: string) => {
    if (selectedAmenities.includes(amenity)) {
      setSelectedAmenities(selectedAmenities.filter(a => a !== amenity));
    } else {
      setSelectedAmenities([...selectedAmenities, amenity]);
    }
  };

  // Checkout flow
  const handleProceedToCheckout = (data: any) => {
    setSelectedProperty(null);
    setCheckoutData(data);
  };

  const handlePaymentSuccess = (newRes: BookingReservation) => {
    setCheckoutData(null);
    setReservations(prev => [newRes, ...prev]);
    setBookingAutomationSummary(null);
    setConfirmedReservation(newRes);

    // Live revenue metric update
    setMetrics(prev => ({
      ...prev,
      totalRevenueYTD: prev.totalRevenueYTD + newRes.subtotal,
      upcomingPayout: prev.upcomingPayout + Math.round(newRes.subtotal * 0.85)
    }));

    // Trigger backend booking workflow: separate Guest Confirmation + Owner Notification + Checkout Cleaning Task
    const bookedProp = properties.find((p) => p.id === newRes.propertyId);
    const ownerProfile =
      users.find((u) => u.id === bookedProp?.ownerId) ||
      users.find((u) => u.role === 'owner');

    void opsApi
      .triggerBookingConfirmed({
        bookingId: newRes.id,
        propertyId: newRes.propertyId,
        propertyName: newRes.propertyName,
        propertyAddress: newRes.propertyAddress,
        guestName: newRes.guestName,
        guestEmail: newRes.guestEmail,
        ownerName: ownerProfile?.name || 'Property Owner',
        ownerEmail: ownerProfile?.email || 'owner@ocrentalpro.com',
        checkInDate: newRes.checkInDate,
        checkOutDate: newRes.checkOutDate,
        nightsCount: newRes.nightsCount,
        guestsCount: newRes.guestsCount,
        subtotal: newRes.subtotal,
        totalAmount: newRes.totalAmount,
        channel: newRes.channel,
        doorCode: newRes.doorCode,
        parkingPassCode: newRes.parkingPassCode,
      })
      .then((res) => {
        const cleaningTask = res.createdTasks.find((t) => t.type === 'cleaning');
        setBookingAutomationSummary({
          guestConfirmationSent: res.createdNotifications.some(
            (n) => n.eventType === 'guest_booking_confirmation'
          ),
          ownerNotificationSent: res.createdNotifications.some(
            (n) => n.eventType === 'owner_booking_notification'
          ),
          checkoutCleaningDate: cleaningTask?.scheduledDate || newRes.checkOutDate,
          cleaningAssignedTo: cleaningTask?.assignedToName,
        });
        if (opsToken) {
          void refreshOpsState();
        }
      })
      .catch(() => {
        // Non-blocking UI fallback if backend is restarting
      });

    void syncBookingToUnitGoogleCalendar(newRes);
  };

  // Owner block date action
  const handleBlockDates = (propertyId: string, startDate: string, endDate: string) => {
    const prop = properties.find(p => p.id === propertyId);
    if (!prop) return;

    const blockRes: BookingReservation = {
      id: `BLK-${Math.floor(1000 + Math.random() * 9000)}`,
      propertyId: prop.id,
      propertyName: prop.title,
      propertyImage: prop.featuredImage,
      propertyAddress: prop.streetAddress,
      guestName: `${currentUser.name} (Owner Block)`,
      guestEmail: currentUser.email,
      guestPhone: '(410) 289-PROS',
      checkInDate: startDate,
      checkOutDate: endDate,
      nightsCount: 4,
      guestsCount: 4,
      nightlyRate: 0,
      subtotal: 0,
      cleaningFee: 0,
      worcesterRoomTax: 0,
      mdSalesTax: 0,
      serviceFee: 0,
      addonsCost: 0,
      selectedAddons: [],
      totalAmount: 0,
      paymentMethod: 'Credit Card',
      paymentStatus: 'PAID',
      transactionId: 'owner_block_bypass',
      doorCode: '7744#',
      wifiNetwork: `${prop.neighborhood}_Guest`,
      wifiPassword: 'OceanBreeze2026!',
      parkingPassCode: 'OWNER-PERMIT',
      createdAt: new Date().toISOString().split('T')[0],
      channel: 'Direct Website',
      status: 'Confirmed'
    };

    setReservations(prev => [blockRes, ...prev]);
    void syncBookingToUnitGoogleCalendar(blockRes);
  };

  const handleUpdateRule = (updatedRule: AutomatedMessageRule) => {
    setMessageRules(prev => prev.map(r => r.id === updatedRule.id ? updatedRule : r));
  };

  // Reviews handlers
  const handleSubmitReview = (newReview: ReviewItem) => {
    setReviews(prev => [newReview, ...prev]);
  };

  const handleOwnerReply = (reviewId: string, replyText: string) => {
    setReviews(prev => prev.map(r => {
      if (r.id === reviewId) {
        return {
          ...r,
          ownerResponse: {
            text: replyText,
            respondedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            responderName: `${currentUser.name} (Host)`
          }
        };
      }
      return r;
    }));
  };

  const pendingReviewsCount = reviews.filter(r => r.moderationStatus === 'pending').length;

  return (
    <div className="min-h-screen bg-[#f6fafd] text-slate-800 flex flex-col selection:bg-sky-200 selection:text-sky-950 font-['Plus_Jakarta_Sans']">
      
      {/* Global Navigation Header with Role Switcher */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAppraisal={() => setIsAppraisalOpen(true)}
        onOpenGuestPortal={() => setActiveTab('guest_portal')}
        currentUser={currentUser}
        allUsers={users}
        onSwitchUser={(user) => setCurrentUser(user)}
        pendingReviewsCount={pendingReviewsCount}
      />

      {/* Main View Router */}
      <main className="flex-1">
        {calendarSyncBanner && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{calendarSyncBanner}</span>
            </div>
          </div>
        )}
        
        {/* TAB 1: GUEST BOOKING ENGINE */}
        {activeTab === 'booking' && (
          <div>
            {/* Hero Search Engine */}
            <SearchHero
              locationFilter={locationFilter}
              setLocationFilter={setLocationFilter}
              checkInDate={checkInDate}
              setCheckInDate={setCheckInDate}
              checkOutDate={checkOutDate}
              setCheckOutDate={setCheckOutDate}
              guestsCount={guestsCount}
              setGuestsCount={setGuestsCount}
              selectedAmenities={selectedAmenities}
              toggleAmenity={toggleAmenity}
              onSearchSubmit={() => {}}
            />

            {/* Property Grid Results */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-sky-100 gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-sky-950 font-['Outfit']">
                    Available Ocean City, MD Rentals
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Showing {filteredProperties.length} verified vacation homes • Keyless check-in, 3D tours & 100% direct pricing
                  </p>
                </div>

                <div className="flex items-center space-x-2 text-xs text-slate-600">
                  <span>Filtered for:</span>
                  <span className="font-bold text-sky-900 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-200">
                    {locationFilter}
                  </span>
                </div>
              </div>

              {filteredProperties.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                  {filteredProperties.map((property) => (
                    <PropertyCard
                      key={property.id}
                      property={property}
                      onSelectProperty={(p) => setSelectedProperty(p)}
                      calculatedPricePerNight={property.summerPrice}
                      nightsCount={7}
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white p-12 text-center rounded-3xl border border-sky-100 max-w-lg mx-auto shadow-sm">
                  <Waves className="w-12 h-12 text-sky-700 mx-auto mb-3" />
                  <h3 className="text-lg font-bold text-sky-950">No Properties Found</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Try adjusting your location or amenities filter to view more Ocean City vacation homes.
                  </p>
                  <button
                    onClick={() => {
                      setLocationFilter('All Ocean City');
                      setSelectedAmenities([]);
                    }}
                    className="mt-4 px-4 py-2 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl shadow-sm"
                  >
                    Reset Filters
                  </button>
                </div>
              )}
            </section>

            {/* Why Book Direct Section */}
            <section className="bg-sky-50/60 py-16 border-y border-sky-100">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-3xl mx-auto mb-12">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-900 bg-white px-3.5 py-1 rounded-full border border-sky-200 shadow-xs">
                    The OC Rental Pro Difference
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-extrabold font-['Outfit'] text-sky-950 mt-3">
                    Why Smart Travelers Book Direct With Us
                  </h2>
                  <p className="mt-2 text-slate-600 text-sm">
                    Avoid high third-party commissions, preview listings with 3D virtual tours, and enjoy 24/7 local hospitality along Coastal Highway.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="p-6 rounded-2xl bg-white border border-sky-100 shadow-sm hover:shadow-md transition space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center font-bold border border-sky-100">
                      <DollarSign className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-sky-950 font-['Outfit']">
                      Save 14% on Booking Fees
                    </h3>
                    <p className="text-slate-600 text-xs leading-relaxed">
                      Major platforms like Airbnb and VRBO tack on up to 14% in guest service fees. Booking directly on our website eliminates middleman fees completely.
                    </p>
                  </div>

                  <div className="p-6 rounded-2xl bg-white border border-sky-100 shadow-sm hover:shadow-md transition space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold border border-sky-100">
                      <Compass className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-sky-950 font-['Outfit']">
                      3D Virtual Walkthroughs
                    </h3>
                    <p className="text-slate-600 text-xs leading-relaxed">
                      Walk room-by-room in full 360° view before you book. Inspect oceanfront balconies, boat slips, and kitchen layouts on any phone or desktop.
                    </p>
                  </div>

                  <div className="p-6 rounded-2xl bg-white border border-sky-100 shadow-sm hover:shadow-md transition space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center font-bold border border-sky-100">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-sky-950 font-['Outfit']">
                      Verified Reviews & Host Responses
                    </h3>
                    <p className="text-slate-600 text-xs leading-relaxed">
                      Every review is verified against Worcester County stay records and reviewed by admins. Local hosts respond directly to guest feedback.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: OWNER DASHBOARD */}
        {activeTab === 'owner_dashboard' && (
          currentUser.role === 'guest' ? (
            <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-extrabold text-sky-950 font-['Outfit']">
                Property Owner Access Required
              </h2>
              <p className="text-sm text-slate-600">
                You are currently signed in as <strong>{currentUser.name}</strong> (Guest). To view the Host Command Dashboard, switch to an Owner profile using the role selector in the header!
              </p>
              <button
                onClick={() => {
                  const owner = users.find(u => u.role === 'owner') || users[1];
                  setCurrentUser(owner);
                }}
                className="px-6 py-3 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer"
              >
                Switch to Capt. Dan Miller (Property Owner)
              </button>
            </div>
          ) : (
            <OwnerOverview
              properties={properties}
              reservations={reservations}
              metrics={metrics}
              onOpenAppraisal={() => setIsAppraisalOpen(true)}
              onBlockDates={handleBlockDates}
              currentUser={currentUser}
              reviews={reviews}
              onOwnerReply={handleOwnerReply}
              onOpenVirtualTour={(p) => setVirtualTourProperty(p)}
              onOpenWorkspaceSection={(sec) => {
                setWorkspaceSection(sec);
                setActiveTab('workspace');
              }}
            />
          )
        )}

        {/* TAB: GOOGLE WORKSPACE OPERATIONS HUB */}
        {activeTab === 'workspace' && (
          <WorkspaceHub
            properties={properties}
            reservations={reservations}
            metrics={metrics}
            users={users}
            currentUser={currentUser}
            initialSection={workspaceSection}
          />
        )}

        {/* TAB: PROPERTY MANAGER OPERATIONS, CONTRACTS, TEMPLATES & GROUPS */}
        {activeTab === 'operations' && (
          <OperationsStudio
            properties={properties}
            reservations={reservations}
            users={users}
          />
        )}

        {/* TAB: CLEANER & MAINTENANCE TECH STAFF PORTAL */}
        {activeTab === 'staff_portal' && (
          <StaffPortal
            onOpenAdminOperations={() => setActiveTab('operations')}
          />
        )}

        {/* TAB 3: ADMIN CONTROL PANEL */}
        {activeTab === 'admin_panel' && (
          currentUser.role !== 'admin' ? (
            <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 font-['Outfit']">
                Administrator Permissions Required
              </h2>
              <p className="text-sm text-slate-600">
                The Admin Command Center requires administrator privileges to moderate reviews, configure 3D tours, and manage users. Switch to Sarah Jennings (Admin) to access.
              </p>
              <button
                onClick={() => {
                  const admin = users.find(u => u.role === 'admin') || users[2];
                  setCurrentUser(admin);
                }}
                className="px-6 py-3 bg-sky-800 hover:bg-sky-900 text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer"
              >
                Switch to Sarah Jennings (Administrator)
              </button>
            </div>
          ) : (
            <AdminPanel
              users={users}
              properties={properties}
              reviews={reviews}
              currentUser={currentUser}
              onUpdateUsers={setUsers}
              onUpdateProperties={setProperties}
              onUpdateReviews={setReviews}
              onOpenVirtualTour={(p) => setVirtualTourProperty(p)}
            />
          )
        )}

        {/* TAB 4: DYNAMIC PRICING ENGINE */}
        {activeTab === 'dynamic_pricing' && (
          <DynamicPricingCalculator
            properties={properties}
          />
        )}

        {/* TAB 5: GUEST AUTOMATION & COMMUNICATION */}
        {activeTab === 'guest_automation' && (
          <AutomationRules
            messageRules={messageRules}
            onUpdateRule={handleUpdateRule}
            sampleReservation={reservations[0]}
          />
        )}

        {/* TAB 6: CHANNEL SYNC & INTEGRATIONS */}
        {activeTab === 'channel_sync' && (
          <ChannelManager
            channels={channels}
            properties={properties}
            reservations={reservations}
          />
        )}

        {/* TAB 7: PERFORMANCE ANALYTICS & REPORTING */}
        {activeTab === 'analytics' && (
          <PerformanceReports
            metrics={metrics}
            properties={properties}
            reservations={reservations}
          />
        )}

        {/* TAB 8: GUEST PORTAL & RESERVATION LOOKUP */}
        {activeTab === 'guest_portal' && (
          <GuestLookup
            reservations={reservations}
            defaultReservationId={confirmedReservation?.id}
          />
        )}

      </main>

      {/* Persistent Context-Aware Support Chatbot with Multi-Turn Memory */}
      <SupportChatbot
        currentUser={currentUser}
        currentContext={activeTab}
        activeProperty={selectedProperty}
      />

      {/* Global Footer */}
      <Footer
        setActiveTab={setActiveTab}
        onOpenAppraisal={() => setIsAppraisalOpen(true)}
        onOpenGuestPortal={() => setActiveTab('guest_portal')}
      />

      {/* MODAL 1: Property Details, Reviews & 3D Walkthrough Trigger */}
      {selectedProperty && (
        <PropertyDetailsModal
          property={selectedProperty}
          onClose={() => setSelectedProperty(null)}
          onProceedToCheckout={handleProceedToCheckout}
          initialCheckIn={checkInDate}
          initialCheckOut={checkOutDate}
          initialGuests={guestsCount}
          onOpenVirtualTour={(p) => setVirtualTourProperty(p)}
          reviews={reviews}
          currentUser={currentUser}
          onOpenReviewModal={() => {
            setReviewModalProperty(selectedProperty);
          }}
          onOwnerReply={handleOwnerReply}
        />
      )}

      {/* MODAL 2: Secure Payment Processing Checkout */}
      {checkoutData && (
        <CheckoutModal
          bookingData={checkoutData}
          onClose={() => setCheckoutData(null)}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* MODAL 3: Booking Confirmation Voucher */}
      {confirmedReservation && (
        <BookingSuccessModal
          reservation={confirmedReservation}
          automationSummary={bookingAutomationSummary}
          onClose={() => {
            setConfirmedReservation(null);
            setBookingAutomationSummary(null);
          }}
          onOpenGuestPortal={() => setActiveTab('guest_portal')}
        />
      )}

      {/* MODAL 4: Host Revenue Appraisal Estimator */}
      {isAppraisalOpen && (
        <RentalAppraisalModal
          onClose={() => setIsAppraisalOpen(false)}
        />
      )}

      {/* MODAL 5: 3D Virtual Tour & Walkthrough Showcase */}
      {virtualTourProperty && (
        <VirtualTourModal
          property={virtualTourProperty}
          onClose={() => setVirtualTourProperty(null)}
        />
      )}

      {/* MODAL 6: Guest Review & Star Rating Modal */}
      {reviewModalProperty && (
        <ReviewModal
          property={reviewModalProperty}
          currentUser={currentUser}
          onClose={() => setReviewModalProperty(null)}
          onSubmitReview={handleSubmitReview}
        />
      )}

    </div>
  );
}

export default function App() {
  return (
    <GoogleWorkspaceProvider>
      <OpsProvider>
        <AppContent />
      </OpsProvider>
    </GoogleWorkspaceProvider>
  );
}
