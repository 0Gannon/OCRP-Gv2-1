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

export interface StaffAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: OpsStaffRole;
  specialty?: string;
  active: boolean;
  avatar: string;
  hasPassword: boolean;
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
  linkedTaskId?: string;
  categoryTag?: string;
  scheduledDate: string;
  scheduledTime: string;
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
  threadStaffId: string;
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
  recipientId: string;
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

export interface OpsStateResponse {
  staffAccounts: StaffAccount[];
  groups: ContactGroup[];
  contracts: ContractTemplate[];
  templates: CommunicationTemplate[];
  tasks: OpsTask[];
  messages: OpsMessage[];
  notifications: OpsNotification[];
  routingRules: RoutingRulesConfig | null;
}

async function opsFetch<T>(
  endpoint: string,
  token: string | null,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`/api/ops${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data as T;
}

export const opsApi = {
  getDirectory: () => opsFetch<{ accounts: StaffAccount[] }>('/auth/directory', null),

  login: (email: string, password: string, mode: 'login' | 'setup' = 'login') =>
    opsFetch<{ token: string; account: StaffAccount }>('/auth/login', null, {
      method: 'POST',
      body: JSON.stringify({ email, password, mode }),
    }),

  getState: (token: string) => opsFetch<OpsStateResponse>('/state', token),

  triggerBookingConfirmed: (payload: {
    bookingId: string;
    propertyId: string;
    propertyName: string;
    propertyAddress: string;
    guestName: string;
    guestEmail: string;
    ownerName: string;
    ownerEmail: string;
    checkInDate: string;
    checkOutDate: string;
    nightsCount: number;
    guestsCount: number;
    subtotal: number;
    totalAmount: number;
    channel: string;
    doorCode: string;
    parkingPassCode: string;
  }) =>
    opsFetch<{
      success: boolean;
      createdTasks: OpsTask[];
      createdNotifications: OpsNotification[];
    }>('/booking-confirmed', null, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTask: (token: string, payload: Record<string, any>) =>
    opsFetch<{ task: OpsTask; notification: OpsNotification | null }>('/tasks', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  assignTask: (token: string, taskId: string, staffId: string) =>
    opsFetch<{ task: OpsTask; notification: OpsNotification }>(`/tasks/${encodeURIComponent(taskId)}/assign`, token, {
      method: 'PATCH',
      body: JSON.stringify({ staffId }),
    }),

  updateTaskStatus: (token: string, taskId: string, status: OpsTask['status'], completionNotes?: string) =>
    opsFetch<{ task: OpsTask }>(`/tasks/${encodeURIComponent(taskId)}/status`, token, {
      method: 'PATCH',
      body: JSON.stringify({ status, completionNotes }),
    }),

  updateRoutingRules: (token: string, rules: Partial<RoutingRulesConfig>) =>
    opsFetch<{ routingRules: RoutingRulesConfig }>('/routing-rules', token, {
      method: 'PUT',
      body: JSON.stringify(rules),
    }),

  createContract: (token: string, payload: Omit<ContractTemplate, 'id' | 'updatedAt' | 'createdBy'>) =>
    opsFetch<{ contract: ContractTemplate }>('/contracts', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateContract: (token: string, id: string, payload: Partial<ContractTemplate>) =>
    opsFetch<{ contract: ContractTemplate }>(`/contracts/${encodeURIComponent(id)}`, token, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteContract: (token: string, id: string) =>
    opsFetch<{ deleted: boolean }>(`/contracts/${encodeURIComponent(id)}`, token, {
      method: 'DELETE',
    }),

  createTemplate: (token: string, payload: Omit<CommunicationTemplate, 'id' | 'updatedAt'>) =>
    opsFetch<{ template: CommunicationTemplate }>('/templates', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTemplate: (token: string, id: string, payload: Partial<CommunicationTemplate>) =>
    opsFetch<{ template: CommunicationTemplate }>(`/templates/${encodeURIComponent(id)}`, token, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTemplate: (token: string, id: string) =>
    opsFetch<{ deleted: boolean }>(`/templates/${encodeURIComponent(id)}`, token, {
      method: 'DELETE',
    }),

  createGroup: (token: string, payload: { name: string; category: GroupCategory; description: string }) =>
    opsFetch<{ group: ContactGroup }>('/groups', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addGroupMember: (
    token: string,
    groupId: string,
    payload: { staffId?: string; name?: string; email?: string; phone?: string; roleLabel?: string }
  ) =>
    opsFetch<{ group: ContactGroup }>(`/groups/${encodeURIComponent(groupId)}/members`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeGroupMember: (token: string, groupId: string, memberId: string) =>
    opsFetch<{ group: ContactGroup }>(
      `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
      token,
      { method: 'DELETE' }
    ),

  deleteGroup: (token: string, groupId: string) =>
    opsFetch<{ deleted: boolean }>(`/groups/${encodeURIComponent(groupId)}`, token, {
      method: 'DELETE',
    }),

  createStaffAccount: (
    token: string,
    payload: {
      name: string;
      email: string;
      phone?: string;
      role: OpsStaffRole;
      specialty?: string;
      password?: string;
      groupId?: string;
    }
  ) =>
    opsFetch<{ account: StaffAccount; groups: ContactGroup[] }>('/staff', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleStaffActive: (token: string, staffId: string, active: boolean) =>
    opsFetch<{ account: StaffAccount }>(`/staff/${encodeURIComponent(staffId)}/active`, token, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),

  sendMessage: (token: string, payload: { threadStaffId?: string; body: string; taskId?: string }) =>
    opsFetch<{ message: OpsMessage }>('/messages', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  markNotificationRead: (token: string, id: string) =>
    opsFetch<{ notification: OpsNotification }>(`/notifications/${encodeURIComponent(id)}/read`, token, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: (token: string) =>
    opsFetch<{ success: boolean }>('/notifications/mark-all-read', token, {
      method: 'POST',
    }),
};
