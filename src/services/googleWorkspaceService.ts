import { BookingReservation, OwnerMetric, Property, UserProfile } from '../types';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Your Google Workspace session has expired. Please sign in again.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function workspaceFetch<T = any>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }

  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      errDetail = errJson?.error?.message || JSON.stringify(errJson);
    } catch {
      errDetail = await res.text().catch(() => errDetail);
    }
    throw new Error(`Google API error: ${errDetail}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json();
}

// ============================================================================
// GOOGLE DRIVE: /Rental Units/<unit name> Folder Structure & File Management
// ============================================================================

export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function ensureRentalUnitsRootFolder(
  accessToken: string
): Promise<DriveFolderInfo> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.folder' and name='Rental Units' and trashed=false"
  );
  const search = await workspaceFetch<{ files: DriveFolderInfo[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (search.files && search.files.length > 0) {
    return search.files[0];
  }

  return workspaceFetch<DriveFolderInfo>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Rental Units',
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
}

export async function ensureUnitDriveFolder(
  accessToken: string,
  unitName: string,
  rootFolderId?: string
): Promise<{ rootFolder: DriveFolderInfo; unitFolder: DriveFolderInfo }> {
  const rootFolder = rootFolderId
    ? {
        id: rootFolderId,
        name: 'Rental Units',
        webViewLink: `https://drive.google.com/drive/folders/${rootFolderId}`,
      }
    : await ensureRentalUnitsRootFolder(accessToken);

  const safeName = escapeDriveQuery(unitName);
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${safeName}' and '${rootFolder.id}' in parents and trashed=false`
  );

  const search = await workspaceFetch<{ files: DriveFolderInfo[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (search.files && search.files.length > 0) {
    return { rootFolder, unitFolder: search.files[0] };
  }

  const unitFolder = await workspaceFetch<DriveFolderInfo>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: unitName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [rootFolder.id],
      }),
    }
  );

  return { rootFolder, unitFolder };
}

export async function listDriveFolderFiles(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const data = await workspaceFetch<{ files: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=50`,
    accessToken
  );
  return data.files || [];
}

export async function shareDriveFile(
  accessToken: string,
  fileId: string,
  email: string,
  role: 'reader' | 'commenter' | 'writer' = 'reader'
): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}/permissions?sendNotificationEmail=true`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        type: 'user',
        role,
        emailAddress: email,
      }),
    }
  );
}

export async function uploadFileToDriveFolder(
  accessToken: string,
  folderId: string,
  file: File
): Promise<DriveFileItem> {
  const metadata = {
    name: file.name,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  return workspaceFetch<DriveFileItem>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime,size',
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
}

export async function moveFileToFolder(
  accessToken: string,
  fileId: string,
  targetFolderId: string
): Promise<void> {
  const current = await workspaceFetch<{ parents?: string[] }>(
    `https://www.googleapis.com/drive/v3/files/${fileId}?fields=parents`,
    accessToken
  );
  const previousParents = (current.parents || []).join(',');
  const query = previousParents
    ? `addParents=${encodeURIComponent(targetFolderId)}&removeParents=${encodeURIComponent(previousParents)}`
    : `addParents=${encodeURIComponent(targetFolderId)}`;

  await workspaceFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?${query}&fields=id,parents`,
    accessToken,
    { method: 'PATCH', body: JSON.stringify({}) }
  );
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await workspaceFetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, accessToken, {
    method: 'DELETE',
  });
}

// ============================================================================
// GOOGLE SHEETS: Export Check-Ins, Check-Outs, Guest Info & Metrics
// ============================================================================

export interface SheetsExportOptions {
  includeCheckInsOuts: boolean;
  includeGuestInfo: boolean;
  includeMetrics: boolean;
  includeUnitSummary: boolean;
  folderId?: string;
}

export interface SheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  createdAt: string;
  tabsCreated: string[];
}

export async function exportOperationsToGoogleSheet(
  accessToken: string,
  reservations: BookingReservation[],
  metrics: OwnerMetric,
  properties: Property[],
  options: SheetsExportOptions
): Promise<SheetExportResult> {
  const dateStamp = new Date().toISOString().split('T')[0];
  const title = `OC Rental Pro - Operations & Metrics (${dateStamp})`;

  const sheetsToCreate: { properties: { title: string } }[] = [];
  if (options.includeCheckInsOuts) {
    sheetsToCreate.push({ properties: { title: 'Check-Ins & Check-Outs' } });
  }
  if (options.includeGuestInfo) {
    sheetsToCreate.push({ properties: { title: 'Guest Information' } });
  }
  if (options.includeMetrics) {
    sheetsToCreate.push({ properties: { title: 'Performance Metrics' } });
  }
  if (options.includeUnitSummary) {
    sheetsToCreate.push({ properties: { title: 'Rental Units' } });
  }

  if (sheetsToCreate.length === 0) {
    sheetsToCreate.push({ properties: { title: 'Check-Ins & Check-Outs' } });
  }

  const created = await workspaceFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets: { properties: { title: string } }[];
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: sheetsToCreate,
    }),
  });

  const actualTabNames = created.sheets.map((s) => s.properties.title);
  const dataUpdates: { range: string; values: (string | number)[][] }[] = [];

  if (actualTabNames.includes('Check-Ins & Check-Outs')) {
    const rows: (string | number)[][] = [
      [
        'Booking ID',
        'Rental Unit',
        'Guest Name',
        'Check-In Date',
        'Check-Out Date',
        'Nights',
        'Status',
        'Channel',
        'Door Code',
        'Parking Pass',
        'Total Amount ($)',
      ],
      ...reservations.map((r) => [
        r.id,
        r.propertyName,
        r.guestName,
        r.checkInDate,
        r.checkOutDate,
        r.nightsCount,
        r.status,
        r.channel,
        r.doorCode,
        r.parkingPassCode,
        Number(r.totalAmount.toFixed(2)),
      ]),
    ];
    dataUpdates.push({ range: `'Check-Ins & Check-Outs'!A1`, values: rows });
  }

  if (actualTabNames.includes('Guest Information')) {
    const rows: (string | number)[][] = [
      [
        'Guest Name',
        'Email',
        'Phone',
        'Party Size',
        'Rental Unit',
        'Check-In',
        'Check-Out',
        'Add-Ons',
        'Payment Method',
        'Payment Status',
        'Total Paid ($)',
      ],
      ...reservations.map((r) => [
        r.guestName,
        r.guestEmail,
        r.guestPhone,
        r.guestsCount,
        r.propertyName,
        r.checkInDate,
        r.checkOutDate,
        r.selectedAddons.map((a) => a.name).join(', ') || 'None',
        r.paymentMethod,
        r.paymentStatus,
        Number(r.totalAmount.toFixed(2)),
      ]),
    ];
    dataUpdates.push({ range: `'Guest Information'!A1`, values: rows });
  }

  if (actualTabNames.includes('Performance Metrics')) {
    const managementFee = Math.round(metrics.totalRevenueYTD * 0.15);
    const rows: (string | number)[][] = [
      ['Metric', 'Value', 'Notes'],
      ['Total Revenue YTD ($)', metrics.totalRevenueYTD, 'Gross rental income across all channels'],
      ['Projected Annual Revenue ($)', metrics.projectedRevenue, 'Includes peak Ocean City summer & shoulder events'],
      ['Occupancy Rate (%)', metrics.occupancyRate, 'Active portfolio summer occupancy'],
      ['Average Daily Rate - ADR ($)', metrics.averageDailyRate, 'Dynamic pricing average'],
      ['RevPAR ($)', metrics.revenuePerAvailableRoom, 'Revenue per available rental night'],
      ['Upcoming Owner Payout ($)', metrics.upcomingPayout, `Scheduled for ${metrics.nextPayoutDate}`],
      ['Estimated 15% Management Fee ($)', managementFee, 'Full-service OC Rental Pro management'],
      ['Active Properties', metrics.activePropertiesCount, 'Managed Ocean City units'],
      ['Open Maintenance Tickets', metrics.maintenanceTicketsOpen, 'Tracked in Google Tasks'],
      ['Cleanings Scheduled This Week', metrics.cleaningsScheduledThisWeek, 'Turnover housekeeping'],
      ['Guest Satisfaction Rating', metrics.guestSatisfactionRating, 'Out of 5.00 stars'],
    ];
    dataUpdates.push({ range: `'Performance Metrics'!A1`, values: rows });
  }

  if (actualTabNames.includes('Rental Units')) {
    const rows: (string | number)[][] = [
      [
        'Unit ID',
        'Property Name',
        'Street Address',
        'Neighborhood',
        'License #',
        'Bedrooms',
        'Bathrooms',
        'Max Guests',
        'Off-Season Rate ($)',
        'Summer Peak Rate ($)',
        'Cleaning Fee ($)',
        'Rating',
      ],
      ...properties.map((p) => [
        p.id,
        p.title,
        p.streetAddress,
        p.neighborhood,
        p.rentalLicense,
        p.bedrooms,
        p.bathrooms,
        p.maxGuests,
        p.basePrice,
        p.summerPrice,
        p.cleaningFee,
        p.rating,
      ]),
    ];
    dataUpdates.push({ range: `'Rental Units'!A1`, values: rows });
  }

  if (dataUpdates.length > 0) {
    await workspaceFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: dataUpdates,
        }),
      }
    );
  }

  if (options.folderId) {
    try {
      await moveFileToFolder(accessToken, created.spreadsheetId, options.folderId);
    } catch {
      // File still exists in Drive root even if move fails
    }
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title,
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    tabsCreated: actualTabNames,
  };
}

// ============================================================================
// GOOGLE CALENDAR: Per-Unit Calendars, Auto-Booking Sync & Owner Sharing
// ============================================================================

export interface UnitCalendarInfo {
  id: string;
  summary: string;
  timeZone?: string;
  embedUrl: string;
  openUrl: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink?: string;
  location?: string;
}

export async function listUserCalendars(
  accessToken: string
): Promise<{ id: string; summary: string; timeZone?: string }[]> {
  const data = await workspaceFetch<{
    items?: { id: string; summary: string; timeZone?: string }[];
  }>('https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=100', accessToken);
  return data.items || [];
}

export async function findOrCreateUnitCalendar(
  accessToken: string,
  property: Property
): Promise<UnitCalendarInfo> {
  const targetSummary = `OC Rental Pro - ${property.title}`;
  const calendars = await listUserCalendars(accessToken);
  const existing = calendars.find((c) => c.summary === targetSummary);

  const cal =
    existing ||
    (await workspaceFetch<{ id: string; summary: string; timeZone?: string }>(
      'https://www.googleapis.com/calendar/v3/calendars',
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          summary: targetSummary,
          description: `Automated booking calendar for ${property.title} (${property.streetAddress}, Ocean City, MD). Managed by OC Rental Pro.`,
          location: `${property.streetAddress}, Ocean City, MD`,
          timeZone: 'America/New_York',
        }),
      }
    ));

  const encodedCid = encodeURIComponent(cal.id);
  return {
    id: cal.id,
    summary: cal.summary,
    timeZone: cal.timeZone || 'America/New_York',
    embedUrl: `https://calendar.google.com/calendar/embed?src=${encodedCid}&ctz=America%2FNew_York`,
    openUrl: `https://calendar.google.com/calendar/u/0/r?cid=${encodedCid}`,
  };
}

export async function shareCalendarWithOwner(
  accessToken: string,
  calendarId: string,
  ownerEmail: string
): Promise<void> {
  await workspaceFetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/acl?sendNotifications=true`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        role: 'reader',
        scope: {
          type: 'user',
          value: ownerEmail,
        },
      }),
    }
  );
}

export async function syncReservationToCalendar(
  accessToken: string,
  calendarId: string,
  reservation: BookingReservation
): Promise<CalendarEventItem> {
  const existing = await workspaceFetch<{ items?: CalendarEventItem[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?q=${encodeURIComponent(reservation.id)}&singleEvents=true`,
    accessToken
  );

  const eventBody = {
    summary: `[${reservation.channel}] ${reservation.guestName} (${reservation.id})`,
    location: `${reservation.propertyAddress}, Ocean City, MD`,
    description: [
      `Booking ID: ${reservation.id}`,
      `Guest: ${reservation.guestName} (${reservation.guestsCount} guests)`,
      `Email: ${reservation.guestEmail}`,
      `Phone: ${reservation.guestPhone}`,
      `Channel: ${reservation.channel}`,
      `Status: ${reservation.status}`,
      `Door Code: ${reservation.doorCode}`,
      `Parking Pass: ${reservation.parkingPassCode}`,
      `Total: $${reservation.totalAmount.toFixed(2)}`,
    ].join('\n'),
    start: {
      dateTime: `${reservation.checkInDate}T16:00:00-04:00`,
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: `${reservation.checkOutDate}T10:00:00-04:00`,
      timeZone: 'America/New_York',
    },
  };

  if (existing.items && existing.items.length > 0) {
    const match = existing.items[0];
    return workspaceFetch<CalendarEventItem>(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(match.id)}`,
      accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify(eventBody),
      }
    );
  }

  return workspaceFetch<CalendarEventItem>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(eventBody),
    }
  );
}

export async function listCalendarEvents(
  accessToken: string,
  calendarId: string
): Promise<CalendarEventItem[]> {
  const data = await workspaceFetch<{ items?: CalendarEventItem[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?orderBy=startTime&singleEvents=true&maxResults=50`,
    accessToken
  );
  return data.items || [];
}

// ============================================================================
// GOOGLE DOCS: Owner Property Management Agreements
// ============================================================================

export interface ManagementContractDoc {
  documentId: string;
  title: string;
  webViewLink: string;
  propertyId: string;
  ownerName: string;
  ownerEmail: string;
  commissionRate: number;
  effectiveDate: string;
  contentText?: string;
}

export function extractDocPlainText(doc: any): string {
  const content = doc?.body?.content || [];
  const lines: string[] = [];

  for (const element of content) {
    if (element.paragraph?.elements) {
      const paragraphText = element.paragraph.elements
        .map((el: any) => el.textRun?.content || '')
        .join('');
      lines.push(paragraphText);
    }
  }
  return lines.join('').trim();
}

export async function createOwnerContractDoc(
  accessToken: string,
  property: Property,
  owner: UserProfile,
  commissionRate: number,
  unitFolderId?: string
): Promise<ManagementContractDoc> {
  const effectiveDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const title = `Management Agreement - ${property.title} (${owner.name})`;

  const created = await workspaceFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );

  const contractBody = [
    'OC RENTAL PRO — SHORT-TERM VACATION RENTAL MANAGEMENT AGREEMENT',
    '',
    `Effective Date: ${effectiveDate}`,
    `Management Company: OC Rental Pro LLC (128th St & Coastal Hwy, Ocean City, MD 21842)`,
    `Property Owner: ${owner.name} (${owner.email}${owner.phone ? ` • ${owner.phone}` : ''})`,
    '',
    '1. MANAGED RENTAL PROPERTY',
    `Unit Name: ${property.title}`,
    `Street Address: ${property.streetAddress}, Ocean City, MD`,
    `Worcester County Rental License: ${property.rentalLicense}`,
    `Configuration: ${property.bedrooms} Bedrooms / ${property.bathrooms} Bathrooms (Sleeps up to ${property.maxGuests})`,
    '',
    '2. MANAGEMENT SERVICES & CHANNEL DISTRIBUTION',
    'OC Rental Pro agrees to provide full-service short-term rental management including direct bookings, real-time Airbnb/VRBO/Booking.com calendar synchronization, dynamic Ocean City seasonal pricing optimization, 24/7 guest support, smart lock keypad access provisioning, and turnover housekeeping coordination.',
    '',
    '3. MANAGEMENT COMMISSION & OWNER PAYOUTS',
    `Management Fee: ${commissionRate}% of gross rental tariff (excluding guest-paid cleaning fees and Maryland/Worcester County room & sales taxes).`,
    'Owner Payouts: Net proceeds are reconciled monthly and deposited directly to the Owner account on file by the 1st business day of each month, accompanied by an itemized Google Sheets & PDF Owner Statement.',
    '',
    '4. HOUSEKEEPING, MAINTENANCE & INSPECTIONS',
    `Standard Guest Turnover Cleaning Fee: $${property.cleaningFee}.`,
    'Preventative maintenance and cleaning requests are tracked in Google Tasks and dispatched immediately to certified Ocean City cleaning crews and maintenance technicians. Single-item repairs exceeding $350 require prior Owner approval except in emergency situations.',
    '',
    '5. OWNER PERSONAL USE',
    'Owner retains unlimited personal stay dates at $0 management commission, subject to existing confirmed guest reservations, managed directly through the OC Rental Pro Owner Portal and synced to the unit Google Calendar.',
    '',
    '6. TERM & SIGNATURES',
    'This Agreement remains in effect for twelve (12) months from the Effective Date and renews annually unless either party provides 30 days written notice.',
    '',
    `Property Owner Signature: ___________________________   Date: ${effectiveDate}`,
    `Printed Name: ${owner.name}`,
    '',
    `OC Rental Pro Authorized Representative: ___________________________   Date: ${effectiveDate}`,
    'Title: Managing Director, OC Rental Pro LLC',
  ].join('\n');

  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${created.documentId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: contractBody,
            },
          },
          {
            updateParagraphStyle: {
              range: { startIndex: 1, endIndex: 66 },
              paragraphStyle: { namedStyleType: 'HEADING_1' },
              fields: 'namedStyleType',
            },
          },
        ],
      }),
    }
  );

  if (unitFolderId) {
    try {
      await moveFileToFolder(accessToken, created.documentId, unitFolderId);
    } catch {
      // Keep created document even if moving to subfolder fails
    }
  }

  return {
    documentId: created.documentId,
    title: created.title,
    webViewLink: `https://docs.google.com/document/d/${created.documentId}/edit`,
    propertyId: property.id,
    ownerName: owner.name,
    ownerEmail: owner.email,
    commissionRate,
    effectiveDate,
    contentText: contractBody,
  };
}

export async function createCustomContractGoogleDoc(
  accessToken: string,
  title: string,
  bodyText: string,
  unitFolderId?: string
): Promise<{ documentId: string; title: string; webViewLink: string }> {
  const created = await workspaceFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );

  const firstLineEnd = Math.min(bodyText.indexOf('\n') > 0 ? bodyText.indexOf('\n') + 1 : bodyText.length + 1, 140);

  await workspaceFetch(
    `https://docs.googleapis.com/v1/documents/${created.documentId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: bodyText,
            },
          },
          ...(firstLineEnd > 2
            ? [
                {
                  updateParagraphStyle: {
                    range: { startIndex: 1, endIndex: firstLineEnd },
                    paragraphStyle: { namedStyleType: 'HEADING_1' },
                    fields: 'namedStyleType',
                  },
                },
              ]
            : []),
        ],
      }),
    }
  );

  if (unitFolderId) {
    try {
      await moveFileToFolder(accessToken, created.documentId, unitFolderId);
    } catch {
      // Keep document even if moving into unit folder fails
    }
  }

  return {
    documentId: created.documentId,
    title: created.title,
    webViewLink: `https://docs.google.com/document/d/${created.documentId}/edit`,
  };
}

export async function fetchGoogleDocContent(
  accessToken: string,
  documentId: string
): Promise<{ title: string; contentText: string; webViewLink: string }> {
  const doc = await workspaceFetch<any>(
    `https://docs.googleapis.com/v1/documents/${documentId}`,
    accessToken
  );
  return {
    title: doc.title || 'Rental Management Agreement',
    contentText: extractDocPlainText(doc),
    webViewLink: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

export async function findContractsInDrive(
  accessToken: string,
  folderId?: string
): Promise<DriveFileItem[]> {
  const parentFilter = folderId ? `'${folderId}' in parents and ` : '';
  const q = encodeURIComponent(
    `${parentFilter}mimeType='application/vnd.google-apps.document' and name contains 'Management Agreement' and trashed=false`
  );
  const res = await workspaceFetch<{ files: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc&pageSize=20`,
    accessToken
  );
  return res.files || [];
}

// ============================================================================
// GOOGLE TASKS: Cleaning & Maintenance Request Tracking
// ============================================================================

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
  updated?: string;
  taskListId?: string;
  category?: 'cleaning' | 'maintenance';
}

export async function ensureTaskList(
  accessToken: string,
  title: string
): Promise<GoogleTaskList> {
  const lists = await workspaceFetch<{ items?: GoogleTaskList[] }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=50',
    accessToken
  );
  const existing = (lists.items || []).find((l) => l.title === title);
  if (existing) return existing;

  return workspaceFetch<GoogleTaskList>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    }
  );
}

export async function listTasksInList(
  accessToken: string,
  taskListId: string,
  category: 'cleaning' | 'maintenance'
): Promise<GoogleTaskItem[]> {
  const data = await workspaceFetch<{ items?: GoogleTaskItem[] }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&showHidden=true&maxResults=50`,
    accessToken
  );
  return (data.items || []).map((t) => ({ ...t, taskListId, category }));
}

export async function createGoogleTask(
  accessToken: string,
  taskListId: string,
  payload: { title: string; notes: string; dueDate?: string }
): Promise<GoogleTaskItem> {
  const body: Record<string, any> = {
    title: payload.title,
    notes: payload.notes,
  };
  if (payload.dueDate) {
    body.due = `${payload.dueDate}T12:00:00.000Z`;
  }

  return workspaceFetch<GoogleTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export async function updateGoogleTaskStatus(
  accessToken: string,
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<GoogleTaskItem> {
  return workspaceFetch<GoogleTaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
      }),
    }
  );
}

export async function deleteGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await workspaceFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

// ============================================================================
// GMAIL: Send Dispatch Emails to Cleaners & Maintenance Technicians
// ============================================================================

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; body: string }
): Promise<{ id: string; threadId: string }> {
  const rawMessage = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');

  return workspaceFetch<{ id: string; threadId: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        raw: toBase64Url(rawMessage),
      }),
    }
  );
}

// ============================================================================
// GOOGLE MEET: Create Live Video Spaces for Owner Consultations & Inspections
// ============================================================================

export interface MeetSpaceInfo {
  name: string;
  meetingUri: string;
  meetingCode: string;
  topic?: string;
  unitName?: string;
  createdAt: string;
}

export async function createGoogleMeetSpace(
  accessToken: string,
  meta?: { topic?: string; unitName?: string }
): Promise<MeetSpaceInfo> {
  const data = await workspaceFetch<{
    name: string;
    meetingUri: string;
    meetingCode: string;
  }>('https://meet.googleapis.com/v2/spaces', accessToken, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  return {
    name: data.name,
    meetingUri: data.meetingUri,
    meetingCode: data.meetingCode,
    topic: meta?.topic || 'OC Rental Pro Meeting',
    unitName: meta?.unitName,
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}
