import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Confined server-side data directory (no user input in path)
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'ops-store.json');

// Session signing secret: reads from process.env with ephemeral random fallback in memory
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export type OpsStaffRole = 'admin' | 'cleaner' | 'maintenance';
export type GroupCategory = 'owner' | 'guest' | 'cleaner' | 'maintenance' | 'vendor' | 'admin' | 'custom';
export type TemplateAudience = 'owner' | 'guest' | 'cleaner' | 'maintenance' | 'vendor' | 'admin';
export type TemplateEventType =
  | 'rental_contract'
  | 'owner_booking_notification'
  | 'guest_booking_confirmation'
  | 'cleaning_assignment'
  | 'cleaning_checkout_reminder'
  | 'maintenance_assignment'
  | 'pm_assignment_alert'
  | 'custom';

export interface StaffAccountRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: OpsStaffRole;
  specialty?: string;
  active: boolean;
  avatar: string;
  passwordSalt: string | null;
  passwordHash: string | null; // null = unclaimed first-run setup
  createdAt: string;
}

export interface ContactGroup {
  id: string;
  name: string;
  category: GroupCategory;
  description: string;
  isSystem: boolean;
  memberIds: string[];
  customMembers: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    active: boolean;
    roleLabel: string;
  }[];
  createdAt: string;
}

export interface ContractClause {
  id: string;
  heading: string;
  body: string;
}

export interface ContractTemplate {
  id: string;
  name: string;
  contractType: 'owner_management' | 'guest_rental' | 'vendor_service' | 'custom';
  targetGroupId?: string;
  description: string;
  headerTitle: string;
  clauses: ContractClause[];
  signatureBlock: string;
  updatedAt: string;
  createdBy: string;
}

export interface CommunicationTemplate {
  id: string;
  name: string;
  eventType: TemplateEventType;
  audience: TemplateAudience;
  targetGroupId?: string;
  channel: 'Email & In-App' | 'Email Only' | 'In-App & SMS';
  subject: string;
  body: string;
  isActive: boolean;
  updatedAt: string;
}

export interface OpsTask {
  id: string;
  type: 'cleaning' | 'maintenance' | 'pm_assign';
  status: 'unassigned' | 'assigned' | 'in_progress' | 'completed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  title: string;
  description: string;
  propertyId: string;
  propertyName: string;
  propertyAddress: string;
  bookingId?: string;
  linkedTaskId?: string; // For pm_assign tasks pointing to the cleaning/maintenance task
  categoryTag?: string; // e.g., Turnover, HVAC, Plumbing, Smart Lock
  scheduledDate: string; // YYYY-MM-DD (checkout date for auto cleaning tasks)
  scheduledTime: string; // e.g., "10:00 AM"
  assignedToId?: string;
  assignedToName?: string;
  assignedToEmail?: string;
  assignedGroupId?: string;
  completionNotes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OpsMessage {
  id: string;
  threadStaffId: string; // The cleaner or maintenance tech's user ID
  senderId: string;
  senderName: string;
  senderRole: OpsStaffRole;
  recipientId: string;
  taskId?: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export interface OpsNotification {
  id: string;
  recipientId: string; // Staff/PM ID, or 'all_admins', or email
  recipientName: string;
  recipientRole: TemplateAudience;
  channel: string;
  templateId?: string;
  eventType: TemplateEventType;
  subject: string;
  body: string;
  relatedTaskId?: string;
  relatedBookingId?: string;
  read: boolean;
  createdAt: string;
}

export interface RoutingRulesConfig {
  autoCreateCheckoutCleaningTask: boolean;
  checkoutCleaningMode: 'pm_assign' | 'auto_round_robin';
  maintenanceRoutingMode: 'pm_assign' | 'auto_by_specialty';
  autoSendGuestConfirmationOnBooking: boolean;
  autoSendOwnerNotificationOnBooking: boolean;
  defaultCleanerGroupId: string;
  defaultMaintenanceGroupId: string;
  defaultPropertyManagerId: string;
  roundRobinCleanerIndex: number;
}

export interface OpsStoreData {
  staffAccounts: StaffAccountRecord[];
  groups: ContactGroup[];
  contracts: ContractTemplate[];
  templates: CommunicationTemplate[];
  tasks: OpsTask[];
  messages: OpsMessage[];
  notifications: OpsNotification[];
  routingRules: RoutingRulesConfig;
}

// ============================================================================
// PASSWORD HASHING (scrypt) & HMAC BEARER SESSION TOKENS
// ============================================================================

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: OpsStaffRole;
  exp: number;
}

export function createSessionToken(account: StaffAccountRecord): string {
  const payload: SessionPayload = {
    userId: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeAccount(acc: StaffAccountRecord) {
  return {
    id: acc.id,
    name: acc.name,
    email: acc.email,
    phone: acc.phone,
    role: acc.role,
    specialty: acc.specialty,
    active: acc.active,
    avatar: acc.avatar,
    hasPassword: Boolean(acc.passwordHash),
    createdAt: acc.createdAt,
  };
}

// ============================================================================
// TEMPLATE RENDERING HELPER
// ============================================================================

export function renderTemplateString(template: string, vars: Record<string, string | number | undefined>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : full;
  });
}

// ============================================================================
// DEFAULT SEED DATA
// ============================================================================

function createInitialStore(): OpsStoreData {
  const today = new Date().toISOString().split('T')[0];

  return {
    staffAccounts: [
      {
        id: 'staff-admin-1',
        name: 'Sarah Jennings (Property Manager)',
        email: 'sarah.admin@ocrentalpro.com',
        phone: '(410) 289-7767',
        role: 'admin',
        specialty: 'Operations & Dispatch Director',
        active: true,
        avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
        passwordSalt: null,
        passwordHash: null,
        createdAt: '2025-01-15',
      },
      {
        id: 'staff-cleaner-1',
        name: 'Maria Delgado',
        email: 'maria.cleaning@ocrentalpro.com',
        phone: '(410) 555-3412',
        role: 'cleaner',
        specialty: 'Oceanfront Turnovers & Linen Staging',
        active: true,
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
        passwordSalt: null,
        passwordHash: null,
        createdAt: '2025-04-02',
      },
      {
        id: 'staff-cleaner-2',
        name: 'Devon Brooks',
        email: 'devon.clean@ocrentalpro.com',
        phone: '(410) 555-8820',
        role: 'cleaner',
        specialty: 'North OC High-Rises & Deep Cleans',
        active: true,
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
        passwordSalt: null,
        passwordHash: null,
        createdAt: '2025-05-19',
      },
      {
        id: 'staff-maint-1',
        name: 'Jake Holloway',
        email: 'jake.maint@ocrentalpro.com',
        phone: '(410) 555-6104',
        role: 'maintenance',
        specialty: 'HVAC, Smart Locks & Plumbing',
        active: true,
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
        passwordSalt: null,
        passwordHash: null,
        createdAt: '2025-02-11',
      },
      {
        id: 'staff-maint-2',
        name: 'Carla Vance',
        email: 'carla.maint@ocrentalpro.com',
        phone: '(410) 555-9045',
        role: 'maintenance',
        specialty: 'Appliances, Electrical & Deck Inspections',
        active: true,
        avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
        passwordSalt: null,
        passwordHash: null,
        createdAt: '2025-06-08',
      },
    ],
    groups: [
      {
        id: 'grp-owners',
        name: 'Property Owners',
        category: 'owner',
        description: 'Ocean City homeowners partnered with OC Rental Pro for management and payouts.',
        isSystem: true,
        memberIds: [],
        customMembers: [
          { id: 'user-owner-1', name: 'Capt. Dan Miller', email: 'dan.miller.oc@gmail.com', phone: '(410) 555-7821', active: true, roleLabel: 'Owner' },
        ],
        createdAt: '2025-01-15',
      },
      {
        id: 'grp-guests',
        name: 'Verified Guests',
        category: 'guest',
        description: 'Direct-booking and repeat Ocean City vacation guests.',
        isSystem: true,
        memberIds: [],
        customMembers: [
          { id: 'user-guest-1', name: 'Alex Morgan', email: 'alex.morgan@vacationer.com', phone: '(301) 555-0144', active: true, roleLabel: 'Guest' },
        ],
        createdAt: '2025-01-15',
      },
      {
        id: 'grp-cleaners',
        name: 'Active Cleaners',
        category: 'cleaner',
        description: 'Certified Ocean City turnover cleaners eligible for checkout cleaning assignments.',
        isSystem: true,
        memberIds: ['staff-cleaner-1', 'staff-cleaner-2'],
        customMembers: [],
        createdAt: '2025-01-15',
      },
      {
        id: 'grp-maintenance',
        name: 'Maintenance Techs',
        category: 'maintenance',
        description: 'Licensed Ocean City HVAC, plumbing, smart lock, and handyman technicians.',
        isSystem: true,
        memberIds: ['staff-maint-1', 'staff-maint-2'],
        customMembers: [],
        createdAt: '2025-01-15',
      },
      {
        id: 'grp-vendors',
        name: 'External Vendors & Contractors',
        category: 'vendor',
        description: 'Pool service, linen rental suppliers, pest control, and emergency coastal contractors.',
        isSystem: true,
        memberIds: [],
        customMembers: [
          { id: 'ven-1', name: 'Delmarva Coastal Linens', email: 'orders@delmarvalinens.com', phone: '(410) 555-4410', active: true, roleLabel: 'Linen Vendor' },
          { id: 'ven-2', name: 'Assateague Pool & Spa Care', email: 'service@assateaguepool.com', phone: '(410) 555-2390', active: true, roleLabel: 'Pool Vendor' },
        ],
        createdAt: '2025-01-15',
      },
    ],
    contracts: [
      {
        id: 'ctr-owner-mgmt',
        name: 'Owner Full-Service Management Agreement',
        contractType: 'owner_management',
        targetGroupId: 'grp-owners',
        description: 'Standard 12-month property management agreement between rental owners and OC Rental Pro.',
        headerTitle: 'OC RENTAL PRO — SHORT-TERM RENTAL MANAGEMENT AGREEMENT',
        clauses: [
          {
            id: 'cl-1',
            heading: '1. Property & Licensing',
            body: 'Owner ({owner_name}, {owner_email}) authorizes OC Rental Pro LLC to manage {property_name} located at {property_address}, Ocean City, MD (Worcester County License: {rental_license}).',
          },
          {
            id: 'cl-2',
            heading: '2. Management Fee & Monthly Reconciliation',
            body: 'OC Rental Pro retains a {commission_rate}% full-service management fee on gross rental revenue. Net owner proceeds are deposited by the 1st business day of each month alongside an itemized Google Sheets & PDF Owner Statement.',
          },
          {
            id: 'cl-3',
            heading: '3. Housekeeping, Maintenance & Automated Dispatch',
            body: 'Standard turnover cleaning fee is ${cleaning_fee} paid by guests. Checkout cleanings and maintenance requests are routed to OC Rental Pro certified cleaners and technicians; single repairs over $350 require prior owner approval.',
          },
          {
            id: 'cl-4',
            heading: '4. Owner Personal Stays & Calendar Access',
            body: 'Owner receives real-time read access to the dedicated unit Google Calendar and may block unlimited personal dates at 0% commission.',
          },
        ],
        signatureBlock: 'Property Owner: {owner_name}   Signature: ______________________   Date: {effective_date}\nOC Rental Pro LLC Representative: Sarah Jennings   Signature: ______________________   Date: {effective_date}',
        updatedAt: today,
        createdBy: 'Sarah Jennings (Property Manager)',
      },
      {
        id: 'ctr-guest-rental',
        name: 'Ocean City Guest Short-Term Rental Contract',
        contractType: 'guest_rental',
        targetGroupId: 'grp-guests',
        description: 'Guest vacation rental contract sent upon booking confirmation covering Worcester County rules, check-in, and deposit terms.',
        headerTitle: 'OC RENTAL PRO — VACATION RENTAL AGREEMENT & HOUSE RULES',
        clauses: [
          {
            id: 'gcl-1',
            heading: '1. Reservation & Occupancy',
            body: 'Guest {guest_name} ({guest_email}) reserves {property_name} ({property_address}) from {checkin_date} (4:00 PM check-in) through {checkout_date} (10:00 AM check-out). Booking ID: {reservation_id}. Total Paid: ${total_amount}.',
          },
          {
            id: 'gcl-2',
            heading: '2. Ocean City Age & Noise Ordinance',
            body: 'Primary renter must be at least 25 years of age. Worcester County quiet hours are strictly enforced from 10:00 PM to 8:00 AM. Smoking inside the property or on private balconies is prohibited.',
          },
          {
            id: 'gcl-3',
            heading: '3. Departure & Turnover Cleaning',
            body: 'Guests must vacate by 10:00 AM on {checkout_date} so our Ocean City housekeeping team can complete turnover sanitation before the next arrival.',
          },
        ],
        signatureBlock: 'Primary Guest: {guest_name}   Accepted Electronically for Booking {reservation_id}   Date: {effective_date}',
        updatedAt: today,
        createdBy: 'Sarah Jennings (Property Manager)',
      },
      {
        id: 'ctr-vendor-sla',
        name: 'Cleaner & Maintenance Vendor Service Agreement',
        contractType: 'vendor_service',
        targetGroupId: 'grp-cleaners',
        description: 'Service-level agreement for active Ocean City cleaners and maintenance contractors.',
        headerTitle: 'OC RENTAL PRO — FIELD SERVICE & TURNOVER CONTRACTOR AGREEMENT',
        clauses: [
          {
            id: 'vcl-1',
            heading: '1. Turnover Window & Quality Standards',
            body: 'Contractor agrees to complete assigned Ocean City checkout turnovers between 10:00 AM and 3:30 PM on checkout day, submitting completion confirmation and photo/notes in the OC Rental Pro Staff Portal.',
          },
          {
            id: 'vcl-2',
            heading: '2. Maintenance Escalation & Access Security',
            body: 'Keypad door codes provided in staff assignments are strictly confidential and expire after service completion. Any damage or urgent HVAC/plumbing issues must be reported immediately via Staff Messaging.',
          },
        ],
        signatureBlock: 'Service Contractor: ______________________   Date: {effective_date}\nOC Rental Pro Operations Director: ______________________',
        updatedAt: today,
        createdBy: 'Sarah Jennings (Property Manager)',
      },
    ],
    templates: [
      {
        id: 'tpl-guest-confirm',
        name: 'Guest Booking Confirmation',
        eventType: 'guest_booking_confirmation',
        audience: 'guest',
        targetGroupId: 'grp-guests',
        channel: 'Email & In-App',
        subject: 'Booking Confirmed! Welcome to {property_name} ({reservation_id})',
        body: 'Hi {guest_name},\n\nYour Ocean City vacation at {property_name} ({property_address}) is officially confirmed!\n\nCheck-In: {checkin_date} at 4:00 PM\nCheck-Out: {checkout_date} at 10:00 AM\nKeyless Door Code: {door_code}\nParking Pass: {parking_pass}\nTotal Paid: ${total_amount}\n\nPlease review your Guest Rental Contract attached in your Guest Portal. Call (410) 289-PROS anytime!',
        isActive: true,
        updatedAt: today,
      },
      {
        id: 'tpl-owner-booking',
        name: 'Owner New Booking Notification',
        eventType: 'owner_booking_notification',
        audience: 'owner',
        targetGroupId: 'grp-owners',
        channel: 'Email & In-App',
        subject: '[Owner Alert] New Confirmed Booking at {property_name} ({checkin_date} – {checkout_date})',
        body: 'Hello {owner_name},\n\nGreat news! Your property {property_name} has a new confirmed booking.\n\nBooking ID: {reservation_id}\nGuest: {guest_name} ({guests_count} guests)\nStay Dates: {checkin_date} to {checkout_date} ({nights_count} nights)\nBooking Channel: {channel}\nGross Rental Subtotal: ${subtotal}\nEstimated Net Owner Payout (85%): ${owner_payout}\n\nThis stay has been queued for your unit Google Calendar and an automated checkout turnover cleaning task has been scheduled for {checkout_date}.',
        isActive: true,
        updatedAt: today,
      },
      {
        id: 'tpl-rental-contract',
        name: 'Rental Contract Delivery',
        eventType: 'rental_contract',
        audience: 'guest',
        targetGroupId: 'grp-guests',
        channel: 'Email & In-App',
        subject: 'Action Required: Your OC Rental Pro Contract for {property_name}',
        body: 'Hello {recipient_name},\n\nYour rental agreement for {property_name} ({property_address}) is ready for review and signature.\n\nStay / Effective Date: {checkin_date} – {checkout_date}\nReference: {reservation_id}\n\nPlease review all Ocean City house rules and terms inside your portal.',
        isActive: true,
        updatedAt: today,
      },
      {
        id: 'tpl-clean-assign',
        name: 'Cleaner Turnover Assignment Notification',
        eventType: 'cleaning_assignment',
        audience: 'cleaner',
        targetGroupId: 'grp-cleaners',
        channel: 'Email & In-App',
        subject: '[Turnover Assigned] {property_name} — Checkout Clean on {scheduled_date}',
        body: 'Hi {staff_name},\n\nYou have been assigned a checkout turnover cleaning:\n\nProperty: {property_name}\nAddress: {property_address}, Ocean City, MD\nScheduled Date: {scheduled_date} at {scheduled_time}\nBooking Ref: {booking_id}\nDetails: {task_description}\n\nLog in to your OC Rental Pro Staff Portal to view your calendar, update job status, or message the Property Manager.',
        isActive: true,
        updatedAt: today,
      },
      {
        id: 'tpl-maint-assign',
        name: 'Maintenance Tech Dispatch Notification',
        eventType: 'maintenance_assignment',
        audience: 'maintenance',
        targetGroupId: 'grp-maintenance',
        channel: 'Email & In-App',
        subject: '[Maintenance Dispatch - {priority}] {property_name}: {task_title}',
        body: 'Hi {staff_name},\n\nA maintenance work order has been routed to you:\n\nUnit: {property_name} ({property_address})\nIssue: {task_title}\nPriority: {priority}\nScheduled Date: {scheduled_date} ({scheduled_time})\nNotes: {task_description}\n\nPlease confirm acceptance and log completion notes inside your Staff Portal.',
        isActive: true,
        updatedAt: today,
      },
      {
        id: 'tpl-pm-assign',
        name: 'Property Manager Unassigned Task Alert',
        eventType: 'pm_assignment_alert',
        audience: 'admin',
        channel: 'Email & In-App',
        subject: '[Assign Staff Required] Checkout Cleaning Created for {property_name} on {scheduled_date}',
        body: 'Property Manager Alert:\n\nBooking {booking_id} ({guest_name}) was confirmed for {property_name}. An unassigned checkout cleaning task has been automatically scheduled for {scheduled_date} at 10:00 AM.\n\nPlease open Operations → Dispatch Queue and assign an active cleaner from the Active Cleaners group.',
        isActive: true,
        updatedAt: today,
      },
    ],
    tasks: [
      {
        id: 'task-clean-1001',
        type: 'cleaning',
        status: 'assigned',
        priority: 'high',
        title: 'Checkout Turnover Cleaning — The Atlantic Pearl',
        description: 'Full 3BR oceanfront turnover, balcony glass wipe-down, restock coffee bar & fresh king/queen linens.',
        propertyId: 'oc-prop-1',
        propertyName: 'The Atlantic Pearl | Direct Oceanfront Penthouse',
        propertyAddress: '6801 Coastal Highway, Unit 804',
        bookingId: 'OC-2026-8841',
        categoryTag: 'Checkout Turnover',
        scheduledDate: '2026-07-25',
        scheduledTime: '10:00 AM',
        assignedToId: 'staff-cleaner-1',
        assignedToName: 'Maria Delgado',
        assignedToEmail: 'maria.cleaning@ocrentalpro.com',
        assignedGroupId: 'grp-cleaners',
        createdBy: 'Automated Checkout Scheduler',
        createdAt: today,
        updatedAt: today,
      },
      {
        id: 'task-maint-1002',
        type: 'maintenance',
        status: 'assigned',
        priority: 'high',
        title: 'Inspect Balcony Sliding Door Lock & Smart Keypad Battery',
        description: 'Verify Schlage Encode battery >80% and lubricate salt-air balcony track before July peak arrival.',
        propertyId: 'oc-prop-1',
        propertyName: 'The Atlantic Pearl | Direct Oceanfront Penthouse',
        propertyAddress: '6801 Coastal Highway, Unit 804',
        categoryTag: 'Smart Locks',
        scheduledDate: '2026-07-17',
        scheduledTime: '1:00 PM',
        assignedToId: 'staff-maint-1',
        assignedToName: 'Jake Holloway',
        assignedToEmail: 'jake.maint@ocrentalpro.com',
        assignedGroupId: 'grp-maintenance',
        createdBy: 'Sarah Jennings (Property Manager)',
        createdAt: today,
        updatedAt: today,
      },
      {
        id: 'task-clean-1003',
        type: 'cleaning',
        status: 'unassigned',
        priority: 'normal',
        title: 'Checkout Turnover Cleaning — Bayside Sunset Oasis',
        description: 'Auto-created on booking checkout date. Full pet-friendly deep turnover & boat dock deck sweep.',
        propertyId: 'oc-prop-3',
        propertyName: 'Bayside Sunset Oasis | Private Boat Slip',
        propertyAddress: '412 Sunset Drive, Bayside Canal',
        bookingId: 'OC-2026-7122',
        categoryTag: 'Checkout Turnover',
        scheduledDate: '2026-08-08',
        scheduledTime: '10:00 AM',
        assignedGroupId: 'grp-cleaners',
        createdBy: 'Automated Checkout Scheduler',
        createdAt: today,
        updatedAt: today,
      },
      {
        id: 'task-pm-1004',
        type: 'pm_assign',
        status: 'assigned',
        priority: 'high',
        title: 'Assign Cleaner: Bayside Sunset Oasis Checkout (2026-08-08)',
        description: 'Booking OC-2026-7122 created an unassigned checkout cleaning task. Select an active cleaner from the Active Cleaners group.',
        propertyId: 'oc-prop-3',
        propertyName: 'Bayside Sunset Oasis | Private Boat Slip',
        propertyAddress: '412 Sunset Drive, Bayside Canal',
        bookingId: 'OC-2026-7122',
        linkedTaskId: 'task-clean-1003',
        categoryTag: 'PM Assignment',
        scheduledDate: '2026-08-08',
        scheduledTime: '10:00 AM',
        assignedToId: 'staff-admin-1',
        assignedToName: 'Sarah Jennings (Property Manager)',
        assignedToEmail: 'sarah.admin@ocrentalpro.com',
        createdBy: 'Automated Checkout Scheduler',
        createdAt: today,
        updatedAt: today,
      },
    ],
    messages: [
      {
        id: 'msg-1',
        threadStaffId: 'staff-cleaner-1',
        senderId: 'staff-admin-1',
        senderName: 'Sarah Jennings (Property Manager)',
        senderRole: 'admin',
        recipientId: 'staff-cleaner-1',
        taskId: 'task-clean-1001',
        body: 'Hi Maria — The Atlantic Pearl has a VIP early check-in request on July 25. Please aim to finish linen staging by 2:30 PM if possible!',
        createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
        read: false,
      },
      {
        id: 'msg-2',
        threadStaffId: 'staff-maint-1',
        senderId: 'staff-admin-1',
        senderName: 'Sarah Jennings (Property Manager)',
        senderRole: 'admin',
        recipientId: 'staff-maint-1',
        taskId: 'task-maint-1002',
        body: 'Hey Jake, please check the balcony track latch at 6801 Coastal Hwy Unit 804 while replacing the smart lock AA batteries.',
        createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
        read: false,
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        recipientId: 'staff-cleaner-1',
        recipientName: 'Maria Delgado',
        recipientRole: 'cleaner',
        channel: 'Email & In-App',
        templateId: 'tpl-clean-assign',
        eventType: 'cleaning_assignment',
        subject: '[Turnover Assigned] The Atlantic Pearl — Checkout Clean on 2026-07-25',
        body: 'Assigned checkout turnover cleaning at 6801 Coastal Highway, Unit 804 on 2026-07-25 at 10:00 AM.',
        relatedTaskId: 'task-clean-1001',
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
      },
      {
        id: 'notif-2',
        recipientId: 'staff-maint-1',
        recipientName: 'Jake Holloway',
        recipientRole: 'maintenance',
        channel: 'Email & In-App',
        templateId: 'tpl-maint-assign',
        eventType: 'maintenance_assignment',
        subject: '[Maintenance Dispatch - HIGH] The Atlantic Pearl: Inspect Balcony Sliding Door Lock',
        body: 'Work order routed to Jake Holloway for 2026-07-17 at 1:00 PM.',
        relatedTaskId: 'task-maint-1002',
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
      },
      {
        id: 'notif-3',
        recipientId: 'staff-admin-1',
        recipientName: 'Sarah Jennings (Property Manager)',
        recipientRole: 'admin',
        channel: 'Email & In-App',
        templateId: 'tpl-pm-assign',
        eventType: 'pm_assignment_alert',
        subject: '[Assign Staff Required] Checkout Cleaning Created for Bayside Sunset Oasis on 2026-08-08',
        body: 'An unassigned checkout cleaning task was automatically scheduled for 2026-08-08. Please assign an active cleaner.',
        relatedTaskId: 'task-clean-1003',
        relatedBookingId: 'OC-2026-7122',
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      },
    ],
    routingRules: {
      autoCreateCheckoutCleaningTask: true,
      checkoutCleaningMode: 'pm_assign',
      maintenanceRoutingMode: 'auto_by_specialty',
      autoSendGuestConfirmationOnBooking: true,
      autoSendOwnerNotificationOnBooking: true,
      defaultCleanerGroupId: 'grp-cleaners',
      defaultMaintenanceGroupId: 'grp-maintenance',
      defaultPropertyManagerId: 'staff-admin-1',
      roundRobinCleanerIndex: 0,
    },
  };
}

let storeCache: OpsStoreData | null = null;

export function loadOpsStore(): OpsStoreData {
  if (storeCache) return storeCache;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      storeCache = JSON.parse(raw) as OpsStoreData;
      return storeCache;
    }
  } catch (err) {
    console.error('Failed to read ops store, initializing fresh defaults:', err);
  }
  storeCache = createInitialStore();
  saveOpsStore(storeCache);
  return storeCache;
}

export function saveOpsStore(data: OpsStoreData): void {
  storeCache = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist ops store:', err);
  }
}
