export type PropertyLocation = 
  | 'All Ocean City'
  | 'Boardwalk & Inlet (1st - 27th St)'
  | 'Midtown Oceanfront (28th - 90th St)'
  | 'North OC & High-Rises (91st - 146th St)'
  | 'Bayside Waterfront & Boat Slips'
  | 'West Ocean City & Harborside';

export type UserRole = 'guest' | 'owner' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar: string;
  phone?: string;
  assignedPropertyIds?: string[]; // For owners: properties they own
  createdAt: string;
}

export interface VirtualTourRoom {
  id: string;
  name: string;
  description: string;
  panoramaUrl: string;
}

export interface VirtualTourData {
  type: 'interactive_360' | 'matterport' | 'kuula' | 'model3d';
  embedUrl?: string;
  title: string;
  description?: string;
  rooms: VirtualTourRoom[];
}

export interface Property {
  id: string;
  title: string;
  tagline: string;
  location: PropertyLocation;
  streetAddress: string;
  neighborhood: string;
  rating: number;
  reviewsCount: number;
  bedrooms: number;
  bathrooms: number;
  maxGuests: number;
  basePrice: number; // Off-season base rate
  summerPrice: number; // Summer peak rate
  cleaningFee: number;
  squareFeet: number;
  images: string[];
  featuredImage: string;
  viewType: 'Direct Oceanfront' | 'Ocean Block (Steps to Sand)' | 'Bayside Canal with Boat Slip' | 'Bayfront Sunset View' | 'Boardwalk View';
  amenities: string[];
  sleepingArrangements: {
    room: string;
    beds: string;
  }[];
  houseRules: string[];
  description: string;
  parkingSpaces: number;
  hasElevator: boolean;
  hasPool: boolean;
  isPetFriendly: boolean;
  hasBoatSlip: boolean;
  rentalLicense: string;
  minimumNights: number;
  airbnbSynced: boolean;
  vrboSynced: boolean;
  bookingComSynced: boolean;
  ownerId: string; // Associated owner ID
  isActive: boolean;
  virtualTour?: VirtualTourData;
}

export interface BookingAddon {
  id: string;
  name: string;
  price: number;
  description: string;
  selected?: boolean;
}

export interface BookingReservation {
  id: string;
  propertyId: string;
  propertyName: string;
  propertyImage: string;
  propertyAddress: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  nightsCount: number;
  guestsCount: number;
  nightlyRate: number;
  subtotal: number;
  cleaningFee: number;
  worcesterRoomTax: number; // 5%
  mdSalesTax: number; // 6%
  serviceFee: number;
  addonsCost: number;
  selectedAddons: BookingAddon[];
  totalAmount: number;
  paymentMethod: 'Credit Card' | 'Apple Pay' | 'Google Pay';
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED';
  transactionId: string;
  doorCode: string;
  wifiNetwork: string;
  wifiPassword: string;
  parkingPassCode: string;
  createdAt: string;
  channel: 'Direct Website' | 'Airbnb' | 'VRBO' | 'Booking.com';
  status: 'Confirmed' | 'Active Stay' | 'Completed' | 'Cancelled';
}

export interface OwnerMetric {
  totalRevenueYTD: number;
  projectedRevenue: number;
  occupancyRate: number;
  averageDailyRate: number;
  revenuePerAvailableRoom: number;
  upcomingPayout: number;
  nextPayoutDate: string;
  activePropertiesCount: number;
  maintenanceTicketsOpen: number;
  cleaningsScheduledThisWeek: number;
  guestSatisfactionRating: number;
}

export interface AutomatedMessageRule {
  id: string;
  title: string;
  triggerEvent: 'booking_confirmed' | 'pre_arrival_7d' | 'pre_arrival_24h' | 'day_after_checkin' | 'checkout_morning' | 'post_stay_review' | 'noise_alert';
  triggerLabel: string;
  deliveryMethod: 'SMS & Email' | 'SMS Only' | 'Email Only';
  subject: string;
  bodyTemplate: string;
  isEnabled: boolean;
  sentCount: number;
  lastSent?: string;
}

export interface ChannelSyncInfo {
  channelName: 'Airbnb' | 'VRBO' | 'Booking.com' | 'Expedia';
  status: 'Connected' | 'Syncing' | 'Attention Needed';
  lastSyncedAt: string;
  syncedListingsCount: number;
  iCalExportUrl: string;
  iCalImportUrl: string;
  rateParityEnabled: boolean;
  autoBlockCalendar: boolean;
}

export interface SeasonPricingFactor {
  name: string;
  dateRange: string;
  demandFactor: number;
  minNights: number;
  notes: string;
}

export type ReviewModerationStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewItem {
  id: string;
  propertyId: string;
  propertyTitle: string;
  guestName: string;
  guestEmail?: string;
  guestOrigin: string;
  rating: number; // 1-5
  categoryRatings: {
    cleanliness: number;
    location: number;
    accuracy: number;
    value: number;
  };
  date: string;
  comment: string;
  verified: boolean;
  moderationStatus: ReviewModerationStatus;
  moderatedAt?: string;
  moderatedBy?: string;
  rejectionReason?: string;
  ownerResponse?: {
    text: string;
    respondedAt: string;
    responderName: string;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  suggestedActions?: string[];
}
