import React, { useMemo, useState } from 'react';
import {
  FileText,
  Mail,
  Users,
  GitBranch,
  ClipboardList,
  MessageSquare,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Wrench,
  Send,
  LogOut,
  RefreshCw,
  ExternalLink,
  Bell,
  UserPlus,
  ArrowUp,
  ArrowDown,
  Eye,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useOps } from '../../context/OpsContext';
import { useGoogleWorkspace } from '../../context/GoogleWorkspaceContext';
import {
  opsApi,
  ContractTemplate,
  ContractClause,
  CommunicationTemplate,
  TemplateAudience,
  TemplateEventType,
  GroupCategory,
  OpsStaffRole,
  OpsTask,
} from '../../services/opsService';
import {
  createCustomContractGoogleDoc,
  createGoogleTask,
  ensureTaskList,
  ensureUnitDriveFolder,
  sendGmailMessage,
} from '../../services/googleWorkspaceService';
import { Property, BookingReservation, UserProfile } from '../../types';
import { StaffAuthGate } from './StaffAuthGate';

interface OperationsStudioProps {
  properties: Property[];
  reservations: BookingReservation[];
  users: UserProfile[];
}

type StudioTab = 'dispatch' | 'routing' | 'contracts' | 'templates' | 'groups' | 'messages';

const CONTRACT_MERGE_TAGS = [
  '{owner_name}',
  '{owner_email}',
  '{guest_name}',
  '{guest_email}',
  '{property_name}',
  '{property_address}',
  '{rental_license}',
  '{commission_rate}',
  '{checkin_date}',
  '{checkout_date}',
  '{total_amount}',
  '{cleaning_fee}',
  '{effective_date}',
];

const TEMPLATE_MERGE_TAGS = [
  '{guest_name}',
  '{owner_name}',
  '{property_name}',
  '{property_address}',
  '{booking_id}',
  '{checkin_date}',
  '{checkout_date}',
  '{nights_count}',
  '{guests_count}',
  '{door_code}',
  '{parking_pass}',
  '{total_amount}',
  '{owner_payout}',
  '{staff_name}',
  '{task_title}',
  '{scheduled_date}',
  '{scheduled_time}',
  '{priority}',
];

function applyMergePreview(text: string, vars: Record<string, string>): string {
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    return vars[key] !== undefined ? vars[key] : match;
  });
}

export const OperationsStudio: React.FC<OperationsStudioProps> = ({
  properties,
  reservations,
  users,
}) => {
  const {
    opsToken,
    opsAccount,
    opsState,
    loadingOps,
    logoutStaff,
    refreshOpsState,
    refreshDirectory,
  } = useOps();
  const {
    accessToken,
    needsAuth,
    requestConfirmation,
    unitFolders,
    setUnitFolder,
    rootDriveFolder,
    setRootDriveFolder,
    handleApiError,
  } = useGoogleWorkspace();

  const [activeSubTab, setActiveSubTab] = useState<StudioTab>('dispatch');
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string; link?: string } | null>(null);

  // Dispatch state
  const [selectedAssigneeByTask, setSelectedAssigneeByTask] = useState<Record<string, string>>({});
  const [taskFilter, setTaskFilter] = useState<'all' | 'unassigned' | 'assigned' | 'in_progress' | 'completed'>('all');
  const [newTaskForm, setNewTaskForm] = useState({
    type: 'cleaning' as 'cleaning' | 'maintenance',
    propertyId: properties[0]?.id || '',
    priority: 'normal' as 'low' | 'normal' | 'high' | 'urgent',
    title: '',
    description: '',
    categoryTag: 'General',
    scheduledDate: new Date().toISOString().split('T')[0],
    scheduledTime: '10:30 AM',
    assignedToId: '',
    autoRoute: true,
  });

  // Contract builder state
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [contractDraft, setContractDraft] = useState<Omit<ContractTemplate, 'id' | 'updatedAt' | 'createdBy'> | null>(null);
  const [previewPropertyId, setPreviewPropertyId] = useState<string>(properties[0]?.id || '');
  const [activeClauseId, setActiveClauseId] = useState<string | null>(null);
  const [exportingDoc, setExportingDoc] = useState(false);

  // Template studio state
  const [templateAudienceFilter, setTemplateAudienceFilter] = useState<'all' | TemplateAudience>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [templateDraft, setTemplateDraft] = useState<Omit<CommunicationTemplate, 'id' | 'updatedAt'> | null>(null);

  // Groups & staff state
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [newGroupForm, setNewGroupForm] = useState({
    name: '',
    category: 'custom' as GroupCategory,
    description: '',
  });
  const [addMemberMode, setAddMemberMode] = useState<'staff' | 'external'>('external');
  const [memberStaffId, setMemberStaffId] = useState('');
  const [externalMemberForm, setExternalMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    roleLabel: 'Vendor',
  });
  const [newStaffForm, setNewStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'cleaner' as OpsStaffRole,
    specialty: '',
    password: '',
    groupId: '',
  });

  // Staff Messaging state
  const [activeThreadStaffId, setActiveThreadStaffId] = useState<string>('');
  const [pmMessageText, setPmMessageText] = useState('');

  const flash = (type: 'success' | 'error', text: string, link?: string) => {
    setStatusBanner({ type, text, link });
  };

  // Must be authenticated in backend as admin / property manager
  if (!opsToken || !opsAccount || opsAccount.role !== 'admin') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {opsAccount && opsAccount.role !== 'admin' && (
          <div className="max-w-3xl mx-auto mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900">
            <span>
              Currently signed in as <strong>{opsAccount.name}</strong> ({opsAccount.role}). Sign out to log in as a Property Manager.
            </span>
            <button
              onClick={logoutStaff}
              className="px-3 py-1.5 rounded-lg bg-amber-800 text-white font-semibold hover:bg-amber-900"
            >
              Sign Out
            </button>
          </div>
        )}
        <StaffAuthGate
          allowedRoles={['admin']}
          title="Property Manager Operations Studio"
          subtitle="Sign in to build contracts, manage communication templates, organize groups, and route cleaning & maintenance tasks."
        />
      </div>
    );
  }

  const tasks = opsState?.tasks || [];
  const contracts = opsState?.contracts || [];
  const templates = opsState?.templates || [];
  const groups = opsState?.groups || [];
  const staffAccounts = opsState?.staffAccounts || [];
  const notifications = opsState?.notifications || [];
  const messages = opsState?.messages || [];
  const routingRules = opsState?.routingRules;

  const activeCleaners = staffAccounts.filter((s) => s.role === 'cleaner' && s.active);
  const activeMaintTechs = staffAccounts.filter((s) => s.role === 'maintenance' && s.active);
  const fieldStaff = staffAccounts.filter((s) => s.role !== 'admin');

  const pmAssignQueue = tasks.filter(
    (t) =>
      (t.type === 'pm_assign' && t.status !== 'completed') ||
      (t.type !== 'pm_assign' && t.status === 'unassigned')
  );

  // Deduplicate pm_assign tasks that point to an already-shown unassigned task
  const actionableUnassignedTasks = useMemo(() => {
    const map = new Map<string, { mainTask: OpsTask; pmAlertTask?: OpsTask }>();
    for (const t of tasks) {
      if (t.type !== 'pm_assign' && t.status === 'unassigned') {
        map.set(t.id, { mainTask: t });
      }
    }
    for (const t of tasks) {
      if (t.type === 'pm_assign' && t.status !== 'completed' && t.linkedTaskId) {
        const existing = map.get(t.linkedTaskId);
        if (existing) {
          existing.pmAlertTask = t;
        }
      }
    }
    return Array.from(map.values());
  }, [tasks]);

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'all') return true;
    return t.status === taskFilter;
  });

  // Preview merge vars for contracts & templates
  const previewProperty = properties.find((p) => p.id === previewPropertyId) || properties[0];
  const previewOwner = users.find((u) => u.id === previewProperty?.ownerId) || users.find((u) => u.role === 'owner');
  const previewRes =
    reservations.find((r) => r.propertyId === previewProperty?.id) || reservations[0];

  const previewMergeVars: Record<string, string> = {
    owner_name: previewOwner?.name || 'Capt. Dan Miller',
    owner_email: previewOwner?.email || 'dan.miller@ocowners.com',
    guest_name: previewRes?.guestName || 'Alex Morgan',
    guest_email: previewRes?.guestEmail || 'alex.morgan@example.com',
    property_name: previewProperty?.title || 'Oceanfront Penthouse Suite',
    property_address: previewProperty?.streetAddress || '12801 Coastal Hwy, Ocean City, MD',
    rental_license: previewProperty?.rentalLicense || 'OC-2026-88412',
    commission_rate: '15',
    booking_id: previewRes?.id || 'OC-2026-9914',
    checkin_date: previewRes?.checkInDate || '2026-07-11',
    checkout_date: previewRes?.checkOutDate || '2026-07-18',
    nights_count: String(previewRes?.nightsCount || 7),
    guests_count: String(previewRes?.guestsCount || 6),
    door_code: previewRes?.doorCode || '4829#',
    parking_pass: previewRes?.parkingPassCode || 'OC-PASS-441',
    total_amount: previewRes ? previewRes.totalAmount.toFixed(2) : '3450.00',
    owner_payout: previewRes ? (previewRes.subtotal * 0.85).toFixed(2) : '2550.00',
    cleaning_fee: String(previewProperty?.cleaningFee || 225),
    effective_date: new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    staff_name: activeCleaners[0]?.name || 'Maria Lopez',
    task_title: 'Checkout Turnover Cleaning',
    scheduled_date: previewRes?.checkOutDate || '2026-07-18',
    scheduled_time: '10:30 AM',
    priority: 'HIGH',
  };

  // ==================== HANDLERS ====================

  const handleAssignTask = async (task: OpsTask, pushToGoogle = false) => {
    const staffId = selectedAssigneeByTask[task.id];
    if (!staffId) {
      flash('error', 'Please select an active cleaner or technician first.');
      return;
    }
    try {
      const res = await opsApi.assignTask(opsToken, task.id, staffId);
      await refreshOpsState();
      const staff = staffAccounts.find((s) => s.id === staffId);
      flash('success', `Assigned "${task.title}" to ${staff?.name || 'staff member'} and sent notification.`);

      if (pushToGoogle && !needsAuth && accessToken && staff) {
        const confirmed = await requestConfirmation({
          service: 'Google Tasks & Gmail',
          title: `Sync Assignment to Google Tasks & Email ${staff.name}?`,
          description: `Create a Google Task and send a Gmail dispatch notice to ${staff.email} for "${task.title}".`,
          details: [
            `Assignee: ${staff.name} (${staff.email})`,
            `Property: ${task.propertyName}`,
            `Scheduled: ${task.scheduledDate} at ${task.scheduledTime}`,
          ],
          confirmLabel: 'Sync Task & Send Gmail',
        });
        if (confirmed) {
          try {
            const listTitle =
              task.type === 'maintenance'
                ? 'OC Rental Pro - Maintenance'
                : 'OC Rental Pro - Cleaning';
            const list = await ensureTaskList(accessToken, listTitle);
            await createGoogleTask(accessToken, list.id, {
              title: `${task.propertyName}: ${task.title} (${staff.name})`,
              notes: `${task.description}\nAssigned to: ${staff.name} (${staff.email})\nScheduled: ${task.scheduledDate} ${task.scheduledTime}`,
              dueDate: task.scheduledDate,
            });
            await sendGmailMessage(accessToken, {
              to: staff.email,
              subject: res.notification.subject,
              body: res.notification.body,
            });
            flash('success', `Synced to Google Tasks and emailed ${staff.email} via Gmail.`);
          } catch (err) {
            handleApiError(err);
          }
        }
      }
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Failed to assign task.');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const prop = properties.find((p) => p.id === newTaskForm.propertyId) || properties[0];
    if (!prop || !newTaskForm.title.trim()) {
      flash('error', 'Please provide a property and task title.');
      return;
    }
    try {
      const result = await opsApi.createTask(opsToken, {
        type: newTaskForm.type,
        priority: newTaskForm.priority,
        title: newTaskForm.title.trim(),
        description: newTaskForm.description.trim() || `${newTaskForm.type} request for ${prop.title}`,
        propertyId: prop.id,
        propertyName: prop.title,
        propertyAddress: prop.streetAddress,
        categoryTag: newTaskForm.categoryTag,
        scheduledDate: newTaskForm.scheduledDate,
        scheduledTime: newTaskForm.scheduledTime,
        assignedToId: newTaskForm.assignedToId || undefined,
        autoRoute: !newTaskForm.assignedToId && newTaskForm.autoRoute,
      });
      await refreshOpsState();
      setNewTaskForm((prev) => ({ ...prev, title: '', description: '', assignedToId: '' }));
      flash(
        'success',
        result.task.assignedToName
          ? `Created & routed task to ${result.task.assignedToName}.`
          : 'Created unassigned task in the Property Manager assignment queue.'
      );
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Failed to create task.');
    }
  };

  const handleUpdateRouting = async (patch: Record<string, any>) => {
    try {
      await opsApi.updateRoutingRules(opsToken, patch);
      await refreshOpsState();
      flash('success', 'Automatic routing rules saved.');
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Unable to save routing rules.');
    }
  };

  // Contract Builder helpers
  const selectContractForEdit = (c: ContractTemplate) => {
    setSelectedContractId(c.id);
    setContractDraft({
      name: c.name,
      contractType: c.contractType,
      targetGroupId: c.targetGroupId,
      description: c.description,
      headerTitle: c.headerTitle,
      clauses: c.clauses.map((cl) => ({ ...cl })),
      signatureBlock: c.signatureBlock,
    });
    setActiveClauseId(c.clauses[0]?.id || null);
  };

  const startNewContract = () => {
    const firstClauseId = `cl_${Date.now()}`;
    setSelectedContractId('__new__');
    setContractDraft({
      name: 'New Custom Agreement',
      contractType: 'custom',
      targetGroupId: groups[0]?.id || '',
      description: 'Custom agreement built in OC Rental Pro Contract Builder',
      headerTitle: 'OC RENTAL PRO — SERVICE & RENTAL AGREEMENT',
      clauses: [
        {
          id: firstClauseId,
          heading: '1. Scope & Property Identification',
          body: 'This agreement applies to {property_name} located at {property_address}, Ocean City, MD (License: {rental_license}).',
        },
        {
          id: `cl_${Date.now() + 1}`,
          heading: '2. Terms & Obligations',
          body: 'Effective {effective_date}, both parties agree to uphold Ocean City hospitality standards and timely settlement.',
        },
      ],
      signatureBlock:
        'Authorized Party Signature: ________________________ Date: {effective_date}\nOC Rental Pro Representative: ________________________ Date: {effective_date}',
    });
    setActiveClauseId(firstClauseId);
  };

  const buildRenderedContractText = (draft: Omit<ContractTemplate, 'id' | 'updatedAt' | 'createdBy'>) => {
    const sections = [
      applyMergePreview(draft.headerTitle, previewMergeVars),
      '',
      ...draft.clauses.flatMap((cl) => [
        applyMergePreview(cl.heading, previewMergeVars),
        applyMergePreview(cl.body, previewMergeVars),
        '',
      ]),
      applyMergePreview(draft.signatureBlock, previewMergeVars),
    ];
    return sections.join('\n');
  };

  const handleSaveContract = async () => {
    if (!contractDraft || !contractDraft.name.trim()) {
      flash('error', 'Contract name is required.');
      return;
    }
    try {
      if (selectedContractId && selectedContractId !== '__new__') {
        await opsApi.updateContract(opsToken, selectedContractId, contractDraft);
        flash('success', `Saved changes to "${contractDraft.name}".`);
      } else {
        const res = await opsApi.createContract(opsToken, contractDraft);
        setSelectedContractId(res.contract.id);
        flash('success', `Created new contract "${res.contract.name}".`);
      }
      await refreshOpsState();
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Unable to save contract.');
    }
  };

  const handleDeleteContract = async (id: string) => {
    try {
      await opsApi.deleteContract(opsToken, id);
      if (selectedContractId === id) {
        setSelectedContractId(null);
        setContractDraft(null);
      }
      await refreshOpsState();
      flash('success', 'Contract template deleted.');
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Unable to delete contract.');
    }
  };

  const handleExportContractToGoogleDocs = async () => {
    if (!contractDraft || !previewProperty) return;
    if (needsAuth || !accessToken) {
      flash('error', 'Connect Google Workspace from the top bar first to export directly to Google Docs.');
      return;
    }
    const docTitle = `${contractDraft.name} - ${previewProperty.title}`;
    const confirmed = await requestConfirmation({
      service: 'Google Docs & Drive',
      title: `Export "${contractDraft.name}" to Google Docs?`,
      description: `Create a live Google Doc with merged property details inside "/Rental Units/${previewProperty.title}".`,
      details: [
        `Document Title: ${docTitle}`,
        `Drive Folder: /Rental Units/${previewProperty.title}`,
        `Clauses Included: ${contractDraft.clauses.length}`,
      ],
      confirmLabel: 'Create Google Doc',
    });
    if (!confirmed) return;

    setExportingDoc(true);
    try {
      let folder = unitFolders[previewProperty.id];
      if (!folder) {
        const ensured = await ensureUnitDriveFolder(accessToken, previewProperty.title, rootDriveFolder?.id);
        setRootDriveFolder(ensured.rootFolder);
        setUnitFolder(previewProperty.id, ensured.unitFolder);
        folder = ensured.unitFolder;
      }
      const rendered = buildRenderedContractText(contractDraft);
      const doc = await createCustomContractGoogleDoc(accessToken, docTitle, rendered, folder.id);
      flash('success', `Exported "${doc.title}" to Google Docs.`, doc.webViewLink);
    } catch (err) {
      handleApiError(err);
      flash('error', err instanceof Error ? err.message : 'Google Docs export failed.');
    } finally {
      setExportingDoc(false);
    }
  };

  // Template Studio helpers
  const selectTemplateForEdit = (t: CommunicationTemplate) => {
    setSelectedTemplateId(t.id);
    setTemplateDraft({
      name: t.name,
      eventType: t.eventType,
      audience: t.audience,
      targetGroupId: t.targetGroupId,
      channel: t.channel,
      subject: t.subject,
      body: t.body,
      isActive: t.isActive,
    });
  };

  const startNewTemplate = () => {
    setSelectedTemplateId('__new__');
    setTemplateDraft({
      name: 'New Communication Template',
      eventType: 'custom',
      audience: 'owner',
      targetGroupId: groups[0]?.id || '',
      channel: 'Email & In-App',
      subject: 'Update for {property_name}',
      body: 'Hello {owner_name},\n\nThis is an update regarding {property_name} ({property_address}).\n\nBest regards,\nOC Rental Pro Team',
      isActive: true,
    });
  };

  const handleSaveTemplate = async () => {
    if (!templateDraft || !templateDraft.name.trim()) {
      flash('error', 'Template name is required.');
      return;
    }
    try {
      if (selectedTemplateId && selectedTemplateId !== '__new__') {
        await opsApi.updateTemplate(opsToken, selectedTemplateId, templateDraft);
        flash('success', `Updated template "${templateDraft.name}".`);
      } else {
        const res = await opsApi.createTemplate(opsToken, templateDraft);
        setSelectedTemplateId(res.template.id);
        flash('success', `Created template "${res.template.name}".`);
      }
      await refreshOpsState();
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Failed to save template.');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await opsApi.deleteTemplate(opsToken, id);
      if (selectedTemplateId === id) {
        setSelectedTemplateId(null);
        setTemplateDraft(null);
      }
      await refreshOpsState();
      flash('success', 'Communication template deleted.');
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Failed to delete template.');
    }
  };

  // Groups & Staff handlers
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupForm.name.trim()) return;
    try {
      const res = await opsApi.createGroup(opsToken, newGroupForm);
      setNewGroupForm({ name: '', category: 'custom', description: '' });
      setSelectedGroupId(res.group.id);
      await refreshOpsState();
      flash('success', `Created group "${res.group.name}".`);
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Failed to create group.');
    }
  };

  const handleAddMemberToGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetGroupId = selectedGroupId || groups[0]?.id;
    if (!targetGroupId) return;
    try {
      if (addMemberMode === 'staff') {
        if (!memberStaffId) return;
        await opsApi.addGroupMember(opsToken, targetGroupId, { staffId: memberStaffId });
        setMemberStaffId('');
      } else {
        if (!externalMemberForm.name.trim() || !externalMemberForm.email.trim()) return;
        await opsApi.addGroupMember(opsToken, targetGroupId, externalMemberForm);
        setExternalMemberForm({ name: '', email: '', phone: '', roleLabel: 'Vendor' });
      }
      await refreshOpsState();
      flash('success', 'Member added to group.');
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Unable to add group member.');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffForm.name.trim() || !newStaffForm.email.trim()) return;
    try {
      const res = await opsApi.createStaffAccount(opsToken, {
        name: newStaffForm.name.trim(),
        email: newStaffForm.email.trim(),
        phone: newStaffForm.phone.trim(),
        role: newStaffForm.role,
        specialty: newStaffForm.specialty.trim(),
        password: newStaffForm.password.trim() || undefined,
        groupId: newStaffForm.groupId || undefined,
      });
      setNewStaffForm({
        name: '',
        email: '',
        phone: '',
        role: 'cleaner',
        specialty: '',
        password: '',
        groupId: '',
      });
      await Promise.all([refreshOpsState(), refreshDirectory()]);
      flash(
        'success',
        `Created login for ${res.account.name} (${res.account.role}). ${
          res.account.hasPassword
            ? 'Ready to sign in immediately.'
            : 'They can set their password on first login in Staff Portal.'
        }`
      );
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Failed to create staff account.');
    }
  };

  // Messaging handler
  const selectedThreadStaff =
    fieldStaff.find((s) => s.id === activeThreadStaffId) || fieldStaff[0];
  const activeThreadMessages = messages.filter(
    (m) => selectedThreadStaff && m.threadStaffId === selectedThreadStaff.id
  );

  const handleSendPmMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadStaff || !pmMessageText.trim()) return;
    try {
      await opsApi.sendMessage(opsToken, {
        threadStaffId: selectedThreadStaff.id,
        body: pmMessageText.trim(),
      });
      setPmMessageText('');
      await refreshOpsState();
    } catch (err) {
      flash('error', err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  const activeGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];

  const eventLabel = (ev: TemplateEventType) => {
    switch (ev) {
      case 'guest_booking_confirmation':
        return 'Guest Booking Confirmation';
      case 'owner_booking_notification':
        return 'Owner Booking Notification';
      case 'rental_contract':
        return 'Rental Contract Delivery';
      case 'cleaning_assignment':
        return 'Cleaning Assignment';
      case 'cleaning_checkout_reminder':
        return 'Checkout Reminder';
      case 'maintenance_assignment':
        return 'Maintenance Dispatch';
      case 'pm_assignment_alert':
        return 'PM Assignment Alert';
      default:
        return 'Custom Template';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Bar */}
      <div className="bg-sky-950 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sky-300 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Property Manager Operations Studio</span>
          </div>
          <h1 className="text-2xl font-extrabold font-['Outfit'] tracking-tight">
            Contracts, Templates, Groups & Field Dispatch
          </h1>
          <p className="text-xs text-sky-200 mt-1">
            Signed in as <strong>{opsAccount.name}</strong> ({opsAccount.email}) •{' '}
            {actionableUnassignedTasks.length} pending assignment
            {actionableUnassignedTasks.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refreshOpsState()}
            disabled={loadingOps}
            className="px-3.5 py-2 rounded-xl bg-sky-800 hover:bg-sky-700 text-xs font-semibold text-white flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOps ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={logoutStaff}
            className="px-3.5 py-2 rounded-xl bg-sky-900 hover:bg-sky-800 border border-sky-700 text-xs font-semibold text-sky-100 flex items-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
            {statusBanner.link && (
              <a
                href={statusBanner.link}
                target="_blank"
                rel="noopener noreferrer"
                className="underline inline-flex items-center gap-1 text-sky-800 ml-1"
              >
                Open Google Doc <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-slate-500 hover:text-slate-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-sky-100 pb-3">
        {[
          {
            id: 'dispatch',
            label: 'Dispatch & Assignment Queue',
            icon: ClipboardList,
            count: actionableUnassignedTasks.length,
          },
          { id: 'routing', label: 'Auto-Routing Rules', icon: GitBranch },
          { id: 'contracts', label: 'Contract Builder', icon: FileText, count: contracts.length },
          { id: 'templates', label: 'Templates & Outbox', icon: Mail, count: templates.length },
          { id: 'groups', label: 'Groups & Staff Logins', icon: Users, count: groups.length },
          { id: 'messages', label: 'Staff Messaging', icon: MessageSquare },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as StudioTab)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                isActive
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-sky-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                    isActive
                      ? 'bg-sky-900 text-sky-100'
                      : tab.id === 'dispatch'
                      ? 'bg-[#cf7166] text-white'
                      : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* SUB-TAB 1: DISPATCH & PM ASSIGNMENT QUEUE                         */}
      {/* ================================================================= */}
      {activeSubTab === 'dispatch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: PM Assignment Queue + All Tasks */}
          <div className="lg:col-span-8 space-y-6">
            {/* PM Assignment Queue */}
            <div className="bg-white rounded-2xl border border-[#ebd2ce] overflow-hidden shadow-xs">
              <div className="bg-[#fbf1ef] px-5 py-4 border-b border-[#ebd2ce] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-[#9c453b] flex items-center gap-2">
                    <Bell className="w-4 h-4" />
                    Property Manager Assignment Queue ({actionableUnassignedTasks.length})
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Checkout cleanings created from new bookings and unassigned maintenance requests waiting for staff assignment.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {actionableUnassignedTasks.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    All checkout cleanings and maintenance tasks are currently assigned! Confirm a new booking in the booking engine to see an automated checkout cleaning task appear here.
                  </div>
                ) : (
                  actionableUnassignedTasks.map(({ mainTask, pmAlertTask }) => {
                    const eligiblePool =
                      mainTask.type === 'maintenance' ? activeMaintTechs : activeCleaners;
                    return (
                      <div key={mainTask.id} className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                  mainTask.type === 'cleaning'
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {mainTask.type}
                              </span>
                              <span className="text-[11px] font-semibold text-[#b8594e]">
                                Due {mainTask.scheduledDate} • {mainTask.scheduledTime}
                              </span>
                              {mainTask.bookingId && (
                                <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                  Booking {mainTask.bookingId}
                                </span>
                              )}
                            </div>
                            <h3 className="font-bold text-sm text-slate-900 mt-1">
                              {mainTask.title}
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {mainTask.propertyName} — {mainTask.propertyAddress}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">{mainTask.description}</p>
                            {pmAlertTask && (
                              <p className="text-[11px] text-[#b8594e] mt-1 font-medium">
                                PM Action Task: {pmAlertTask.title}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <select
                            value={selectedAssigneeByTask[mainTask.id] || ''}
                            onChange={(e) =>
                              setSelectedAssigneeByTask((prev) => ({
                                ...prev,
                                [mainTask.id]: e.target.value,
                              }))
                            }
                            className="flex-1 min-w-[200px] text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-sky-700"
                          >
                            <option value="">
                              Select from{' '}
                              {mainTask.type === 'maintenance'
                                ? 'Active Maintenance Techs'
                                : 'Active Cleaners'}{' '}
                              group...
                            </option>
                            {eligiblePool.map((staff) => (
                              <option key={staff.id} value={staff.id}>
                                {staff.name}
                                {staff.specialty ? ` (${staff.specialty})` : ''}
                              </option>
                            ))}
                          </select>

                          <button
                            onClick={() => handleAssignTask(mainTask, false)}
                            className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition cursor-pointer"
                          >
                            Assign & Notify Staff
                          </button>

                          {!needsAuth && accessToken && (
                            <button
                              onClick={() => handleAssignTask(mainTask, true)}
                              className="px-3.5 py-2 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white text-xs font-bold transition cursor-pointer"
                            >
                              Assign + Google Tasks & Gmail
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* All Tasks Board */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-extrabold text-sky-950">
                  All Cleaning, Maintenance & PM Tasks ({filteredTasks.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'unassigned', 'assigned', 'in_progress', 'completed'] as const).map(
                    (status) => (
                      <button
                        key={status}
                        onClick={() => setTaskFilter(status)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize ${
                          taskFilter === status
                            ? 'bg-sky-700 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {status.replace('_', ' ')}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                {filteredTasks.map((t) => (
                  <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            t.type === 'cleaning'
                              ? 'bg-sky-100 text-sky-800'
                              : t.type === 'maintenance'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-[#fbf1ef] text-[#b8594e]'
                          }`}
                        >
                          {t.type === 'pm_assign' ? 'PM Assign' : t.type}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            t.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.status === 'unassigned'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {t.status.replace('_', ' ')}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {t.scheduledDate} • {t.scheduledTime}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900">{t.title}</h4>
                      <p className="text-xs text-slate-500">
                        {t.propertyName} •{' '}
                        {t.assignedToName ? (
                          <span className="text-sky-800 font-semibold">
                            Assigned to {t.assignedToName}
                          </span>
                        ) : (
                          <span className="text-[#b8594e] font-semibold">Unassigned</span>
                        )}
                      </p>
                      {t.completionNotes && (
                        <p className="text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                          Notes: {t.completionNotes}
                        </p>
                      )}
                    </div>

                    {t.status !== 'completed' && (
                      <button
                        onClick={async () => {
                          await opsApi.updateTaskStatus(opsToken, t.id, 'completed', 'Marked complete by PM');
                          await refreshOpsState();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-emerald-50 hover:border-emerald-300 text-xs font-semibold text-slate-700 shrink-0"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Create Cleaning / Maintenance Request */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div>
                <h2 className="text-sm font-extrabold text-sky-950 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#cf7166]" />
                  New Cleaning / Maintenance Request
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Leave assignee blank to test automatic routing rules or send to the PM queue.
                </p>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTaskForm((p) => ({ ...p, type: 'cleaning', assignedToId: '' }))}
                    className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${
                      newTaskForm.type === 'cleaning'
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Cleaning
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTaskForm((p) => ({ ...p, type: 'maintenance', assignedToId: '' }))}
                    className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${
                      newTaskForm.type === 'maintenance'
                        ? 'bg-[#cf7166] text-white border-[#cf7166]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" /> Maintenance
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Property</label>
                  <select
                    value={newTaskForm.propertyId}
                    onChange={(e) => setNewTaskForm((p) => ({ ...p, propertyId: e.target.value }))}
                    className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Task Title</label>
                  <input
                    type="text"
                    required
                    value={newTaskForm.title}
                    onChange={(e) => setNewTaskForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder={
                      newTaskForm.type === 'cleaning'
                        ? 'Deep Turnover & Linen Restock'
                        : 'Inspect HVAC Thermostat & Filter'
                    }
                    className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Category / Trade</label>
                    <input
                      type="text"
                      value={newTaskForm.categoryTag}
                      onChange={(e) => setNewTaskForm((p) => ({ ...p, categoryTag: e.target.value }))}
                      placeholder="HVAC / Plumbing / Turnover"
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Priority</label>
                    <select
                      value={newTaskForm.priority}
                      onChange={(e) =>
                        setNewTaskForm((p) => ({ ...p, priority: e.target.value as any }))
                      }
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    >
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Date</label>
                    <input
                      type="date"
                      value={newTaskForm.scheduledDate}
                      onChange={(e) => setNewTaskForm((p) => ({ ...p, scheduledDate: e.target.value }))}
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Time</label>
                    <input
                      type="text"
                      value={newTaskForm.scheduledTime}
                      onChange={(e) => setNewTaskForm((p) => ({ ...p, scheduledTime: e.target.value }))}
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Assign Staff (Optional)
                  </label>
                  <select
                    value={newTaskForm.assignedToId}
                    onChange={(e) => setNewTaskForm((p) => ({ ...p, assignedToId: e.target.value }))}
                    className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                  >
                    <option value="">Use Automatic Routing Engine</option>
                    {(newTaskForm.type === 'maintenance' ? activeMaintTechs : activeCleaners).map(
                      (s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.specialty ? `(${s.specialty})` : ''}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Details</label>
                  <textarea
                    rows={3}
                    value={newTaskForm.description}
                    onChange={(e) => setNewTaskForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Instructions, keypad access notes, or maintenance issue details..."
                    className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold transition cursor-pointer"
                >
                  Create & Route Request
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: AUTO-ROUTING ENGINE CONFIGURATION                      */}
      {/* ================================================================= */}
      {activeSubTab === 'routing' && routingRules && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
            <div>
              <h2 className="text-base font-extrabold text-sky-950">
                Booking Checkout & Cleaning Routing
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Controls what happens automatically in the backend whenever a guest booking is confirmed.
              </p>
            </div>

            <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-sky-50 border border-sky-100 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-sky-950 block">
                  Auto-Create Cleaning Task on Booking Checkout Date
                </span>
                <span className="text-[11px] text-slate-600">
                  Schedules a 10:30 AM turnover cleaning task on the reservation checkout date automatically.
                </span>
              </div>
              <input
                type="checkbox"
                checked={routingRules.autoCreateCheckoutCleaningTask}
                onChange={(e) =>
                  handleUpdateRouting({ autoCreateCheckoutCleaningTask: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-sky-700"
              />
            </label>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-800 block">
                Checkout Cleaning Assignment Strategy
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateRouting({ checkoutCleaningMode: 'pm_assign' })}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    routingRules.checkoutCleaningMode === 'pm_assign'
                      ? 'border-sky-700 bg-sky-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    Send Assignment Task to Property Manager (Recommended)
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Creates the checkout cleaning task unassigned and dispatches a PM Assignment Task so the manager selects someone from Active Cleaners.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateRouting({ checkoutCleaningMode: 'auto_round_robin' })}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    routingRules.checkoutCleaningMode === 'auto_round_robin'
                      ? 'border-sky-700 bg-sky-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    Automatic Round-Robin Assignment
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Immediately rotates checkout cleanings across members of the Active Cleaners group and notifies them.
                  </p>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Active Cleaners Group
                </label>
                <select
                  value={routingRules.defaultCleanerGroupId}
                  onChange={(e) =>
                    handleUpdateRouting({ defaultCleanerGroupId: e.target.value })
                  }
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Maintenance Techs Group
                </label>
                <select
                  value={routingRules.defaultMaintenanceGroupId}
                  onChange={(e) =>
                    handleUpdateRouting({ defaultMaintenanceGroupId: e.target.value })
                  }
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
            <div>
              <h2 className="text-base font-extrabold text-sky-950">
                Maintenance Routing & Booking Confirmations
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Configure maintenance ticket dispatch and dual Guest/Owner booking notifications.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-800 block">
                Maintenance Request Routing
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateRouting({ maintenanceRoutingMode: 'auto_by_specialty' })}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    routingRules.maintenanceRoutingMode === 'auto_by_specialty'
                      ? 'border-sky-700 bg-sky-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    Auto-Match Maintenance Tech by Specialty
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Matches HVAC, plumbing, electrical, or smart-lock tickets automatically to the best active technician.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateRouting({ maintenanceRoutingMode: 'pm_assign' })}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    routingRules.maintenanceRoutingMode === 'pm_assign'
                      ? 'border-sky-700 bg-sky-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    Hold in Property Manager Queue
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Sends all maintenance requests to the PM Assignment Queue for manual dispatch.
                  </p>
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Send Guest Booking Confirmation Template
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Dispatches the Guest Confirmation template (door code, Wi-Fi, check-in) immediately on booking.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={routingRules.autoSendGuestConfirmationOnBooking}
                  onChange={(e) =>
                    handleUpdateRouting({ autoSendGuestConfirmationOnBooking: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 accent-sky-700"
                />
              </label>

              <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl bg-[#fbf1ef] border border-[#ebd2ce] cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-[#9c453b] block">
                    Send Separate Owner Booking Notification Template
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Dispatches the distinct Owner Notification template (projected payout, stay dates, calendar sync) simultaneously.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={routingRules.autoSendOwnerNotificationOnBooking}
                  onChange={(e) =>
                    handleUpdateRouting({ autoSendOwnerNotificationOnBooking: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 accent-[#cf7166]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: CONTRACT BUILDER                                       */}
      {/* ================================================================= */}
      {activeSubTab === 'contracts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Contract List */}
          <div className="lg:col-span-4 space-y-3">
            <button
              onClick={startNewContract}
              className="w-full py-2.5 px-4 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Build New Contract</span>
            </button>

            <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
              {contracts.map((c) => {
                const isSelected = selectedContractId === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => selectContractForEdit(c)}
                    className={`p-4 cursor-pointer transition ${
                      isSelected ? 'bg-sky-50 border-l-4 border-l-sky-700' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                          {c.contractType.replace('_', ' ')}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 mt-1">{c.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {c.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteContract(c.id);
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                        title="Delete contract"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2">
                      {c.clauses.length} clauses • Updated {c.updatedAt.split('T')[0]}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contract Editor + Live Preview */}
          <div className="lg:col-span-8">
            {!contractDraft ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                <FileText className="w-10 h-10 text-sky-700 mx-auto" />
                <h3 className="text-base font-bold text-sky-950">
                  Select a Contract or Build a New One
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Compose Owner Management Agreements, Guest Short-Term Rental Contracts, or Vendor Agreements with reusable clauses, live merge tags, and direct Google Docs export.
                </p>
                <button
                  onClick={() => (contracts[0] ? selectContractForEdit(contracts[0]) : startNewContract())}
                  className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold"
                >
                  Open First Contract
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-base font-extrabold text-sky-950">Contract Editor</h2>
                    <p className="text-xs text-slate-500">
                      Click any merge variable to insert it into the selected clause.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handleExportContractToGoogleDocs}
                      disabled={exportingDoc}
                      className="px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{exportingDoc ? 'Exporting...' : 'Export to Google Docs'}</span>
                    </button>
                    <button
                      onClick={handleSaveContract}
                      className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Contract</span>
                    </button>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Contract Name
                    </label>
                    <input
                      type="text"
                      value={contractDraft.name}
                      onChange={(e) => setContractDraft({ ...contractDraft, name: e.target.value })}
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Contract Type
                    </label>
                    <select
                      value={contractDraft.contractType}
                      onChange={(e) =>
                        setContractDraft({
                          ...contractDraft,
                          contractType: e.target.value as ContractTemplate['contractType'],
                        })
                      }
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    >
                      <option value="owner_management">Owner Management Agreement</option>
                      <option value="guest_rental">Guest Rental Contract</option>
                      <option value="vendor_service">Vendor / Cleaner Service Agreement</option>
                      <option value="custom">Custom Agreement</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Target Group
                    </label>
                    <select
                      value={contractDraft.targetGroupId || ''}
                      onChange={(e) =>
                        setContractDraft({ ...contractDraft, targetGroupId: e.target.value })
                      }
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    >
                      <option value="">All Groups</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Document Header Title
                  </label>
                  <input
                    type="text"
                    value={contractDraft.headerTitle}
                    onChange={(e) =>
                      setContractDraft({ ...contractDraft, headerTitle: e.target.value })
                    }
                    className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold"
                  />
                </div>

                {/* Merge Tag Pills */}
                <div className="bg-sky-50 border border-sky-100 rounded-xl p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800 block mb-2">
                    Insert Merge Variable into Active Clause
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CONTRACT_MERGE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const targetId = activeClauseId || contractDraft.clauses[0]?.id;
                          if (!targetId) return;
                          setContractDraft({
                            ...contractDraft,
                            clauses: contractDraft.clauses.map((cl) =>
                              cl.id === targetId ? { ...cl, body: `${cl.body} ${tag}` } : cl
                            ),
                          });
                        }}
                        className="px-2 py-1 rounded-lg bg-white border border-sky-200 hover:border-sky-500 text-[11px] font-mono text-sky-900 cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Clauses */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      Contract Clauses ({contractDraft.clauses.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const newClause: ContractClause = {
                          id: `cl_${Date.now()}`,
                          heading: `${contractDraft.clauses.length + 1}. New Clause`,
                          body: '',
                        };
                        setContractDraft({
                          ...contractDraft,
                          clauses: [...contractDraft.clauses, newClause],
                        });
                        setActiveClauseId(newClause.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Clause
                    </button>
                  </div>

                  {contractDraft.clauses.map((clause, idx) => (
                    <div
                      key={clause.id}
                      onClick={() => setActiveClauseId(clause.id)}
                      className={`p-3.5 rounded-xl border space-y-2 ${
                        activeClauseId === clause.id
                          ? 'border-sky-600 bg-sky-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={clause.heading}
                          onChange={(e) =>
                            setContractDraft({
                              ...contractDraft,
                              clauses: contractDraft.clauses.map((cl) =>
                                cl.id === clause.id ? { ...cl, heading: e.target.value } : cl
                              ),
                            })
                          }
                          className="flex-1 text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...contractDraft.clauses];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setContractDraft({ ...contractDraft, clauses: next });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === contractDraft.clauses.length - 1}
                          onClick={() => {
                            const next = [...contractDraft.clauses];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setContractDraft({ ...contractDraft, clauses: next });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setContractDraft({
                              ...contractDraft,
                              clauses: contractDraft.clauses.filter((cl) => cl.id !== clause.id),
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={clause.body}
                        onChange={(e) =>
                          setContractDraft({
                            ...contractDraft,
                            clauses: contractDraft.clauses.map((cl) =>
                              cl.id === clause.id ? { ...cl, body: e.target.value } : cl
                            ),
                          })
                        }
                        className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
                      />
                    </div>
                  ))}
                </div>

                {/* Signature Block */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Signature Block
                  </label>
                  <textarea
                    rows={3}
                    value={contractDraft.signatureBlock}
                    onChange={(e) =>
                      setContractDraft({ ...contractDraft, signatureBlock: e.target.value })
                    }
                    className="w-full text-xs font-mono border border-slate-300 rounded-xl px-3 py-2"
                  />
                </div>

                {/* Live Merged Preview */}
                <div className="border-t border-slate-200 pt-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-sky-700" />
                      Live Merged Contract Preview
                    </span>
                    <select
                      value={previewPropertyId}
                      onChange={(e) => setPreviewPropertyId(e.target.value)}
                      className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                    >
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          Preview with: {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-72 overflow-y-auto leading-relaxed">
                    {buildRenderedContractText(contractDraft)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 4: COMMUNICATION TEMPLATES & AUTOMATED OUTBOX             */}
      {/* ================================================================= */}
      {activeSubTab === 'templates' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Templates list */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={startNewTemplate}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Communication Template</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'guest', 'owner', 'cleaner', 'maintenance', 'admin'] as const).map((aud) => (
                  <button
                    key={aud}
                    onClick={() => setTemplateAudienceFilter(aud)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize ${
                      templateAudienceFilter === aud
                        ? 'bg-sky-700 text-white'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {aud}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
                {templates
                  .filter(
                    (t) =>
                      templateAudienceFilter === 'all' || t.audience === templateAudienceFilter
                  )
                  .map((t) => (
                    <div
                      key={t.id}
                      onClick={() => selectTemplateForEdit(t)}
                      className={`p-4 cursor-pointer transition ${
                        selectedTemplateId === t.id
                          ? 'bg-sky-50 border-l-4 border-l-sky-700'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              t.audience === 'owner'
                                ? 'bg-[#fbf1ef] text-[#b8594e]'
                                : t.audience === 'guest'
                                ? 'bg-sky-100 text-sky-800'
                                : t.audience === 'cleaner'
                                ? 'bg-teal-100 text-teal-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {t.audience}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {eventLabel(t.eventType)}
                          </span>
                        </div>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            t.isActive ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 mt-1">{t.name}</h4>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{t.subject}</p>
                    </div>
                  ))}
              </div>
            </div>

            {/* Right: Template Editor */}
            <div className="lg:col-span-7">
              {!templateDraft ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                  <Mail className="w-10 h-10 text-sky-700 mx-auto" />
                  <h3 className="text-base font-bold text-sky-950">
                    Customize Owner, Guest & Field Staff Templates
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Owner Booking Notifications and Guest Booking Confirmations use separate templates so both fire automatically on checkout confirmation, along with cleaning & maintenance assignment alerts.
                  </p>
                  <button
                    onClick={() => (templates[0] ? selectTemplateForEdit(templates[0]) : startNewTemplate())}
                    className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold"
                  >
                    Edit First Template
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <h3 className="text-base font-extrabold text-sky-950">Template Editor</h3>
                    <div className="flex items-center gap-2">
                      {selectedTemplateId && selectedTemplateId !== '__new__' && (
                        <button
                          onClick={() => handleDeleteTemplate(selectedTemplateId)}
                          className="px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold"
                        >
                          Delete
                        </button>
                      )}
                      <button
                        onClick={handleSaveTemplate}
                        className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" /> Save Template
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Template Name
                      </label>
                      <input
                        type="text"
                        value={templateDraft.name}
                        onChange={(e) =>
                          setTemplateDraft({ ...templateDraft, name: e.target.value })
                        }
                        className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Trigger Event
                      </label>
                      <select
                        value={templateDraft.eventType}
                        onChange={(e) =>
                          setTemplateDraft({
                            ...templateDraft,
                            eventType: e.target.value as TemplateEventType,
                          })
                        }
                        className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                      >
                        <option value="guest_booking_confirmation">Guest Booking Confirmation</option>
                        <option value="owner_booking_notification">Owner Booking Notification</option>
                        <option value="rental_contract">Rental Contract Delivery</option>
                        <option value="cleaning_assignment">Cleaning Assignment</option>
                        <option value="maintenance_assignment">Maintenance Tech Dispatch</option>
                        <option value="pm_assignment_alert">PM Assignment Alert</option>
                        <option value="custom">Custom Communication</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Audience
                      </label>
                      <select
                        value={templateDraft.audience}
                        onChange={(e) =>
                          setTemplateDraft({
                            ...templateDraft,
                            audience: e.target.value as TemplateAudience,
                          })
                        }
                        className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                      >
                        <option value="guest">Guest</option>
                        <option value="owner">Owner</option>
                        <option value="cleaner">Cleaner</option>
                        <option value="maintenance">Maintenance Tech</option>
                        <option value="vendor">Vendor</option>
                        <option value="admin">Property Manager</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Channel
                      </label>
                      <select
                        value={templateDraft.channel}
                        onChange={(e) =>
                          setTemplateDraft({
                            ...templateDraft,
                            channel: e.target.value as CommunicationTemplate['channel'],
                          })
                        }
                        className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                      >
                        <option value="Email & In-App">Email & In-App</option>
                        <option value="Email Only">Email Only</option>
                        <option value="In-App & SMS">In-App & SMS</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <label className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold cursor-pointer">
                        <span>Active</span>
                        <input
                          type="checkbox"
                          checked={templateDraft.isActive}
                          onChange={(e) =>
                            setTemplateDraft({ ...templateDraft, isActive: e.target.checked })
                          }
                          className="accent-sky-700"
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      value={templateDraft.subject}
                      onChange={(e) =>
                        setTemplateDraft({ ...templateDraft, subject: e.target.value })
                      }
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {TEMPLATE_MERGE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setTemplateDraft({
                            ...templateDraft,
                            body: `${templateDraft.body} ${tag}`,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px] font-mono text-sky-900 hover:bg-sky-100 cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Message Body
                    </label>
                    <textarea
                      rows={6}
                      value={templateDraft.body}
                      onChange={(e) =>
                        setTemplateDraft({ ...templateDraft, body: e.target.value })
                      }
                      className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
                    />
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Live Rendered Preview
                    </span>
                    <div className="text-xs font-bold text-slate-900">
                      Subject: {applyMergePreview(templateDraft.subject, previewMergeVars)}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
                      {applyMergePreview(templateDraft.body, previewMergeVars)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Automated Dispatches / Notifications Log */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-sky-950">
                  Automated Dispatch Log (Owner Notifications, Guest Confirmations & Staff Alerts)
                </h3>
                <p className="text-xs text-slate-500">
                  Real server-generated messages triggered by bookings and task routing ({notifications.length} records).
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {notifications.slice(0, 20).map((n) => (
                <div key={n.id} className="p-4 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          n.recipientRole === 'owner'
                            ? 'bg-[#fbf1ef] text-[#b8594e]'
                            : n.recipientRole === 'guest'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        To {n.recipientRole}: {n.recipientName}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {eventLabel(n.eventType)} • {n.channel}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900">{n.subject}</div>
                  <p className="text-xs text-slate-600 whitespace-pre-line line-clamp-3">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 5: GROUPS & STAFF LOGIN ACCOUNTS                          */}
      {/* ================================================================= */}
      {activeSubTab === 'groups' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Groups List + Create New Group */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 className="text-sm font-extrabold text-sky-950">
                  Contact & Operations Groups ({groups.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {groups.map((g) => {
                  const totalMembers = g.memberIds.length + g.customMembers.length;
                  const isSelected = activeGroup?.id === g.id;
                  return (
                    <div
                      key={g.id}
                      onClick={() => setSelectedGroupId(g.id)}
                      className={`p-4 cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected ? 'bg-sky-50 border-l-4 border-l-sky-700' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{g.name}</span>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {g.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{g.description}</p>
                      </div>
                      <span className="text-xs font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded-md shrink-0">
                        {totalMembers}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Create New Group Form */}
            <form
              onSubmit={handleCreateGroup}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-extrabold text-sky-950 flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#cf7166]" /> Create New Group
              </h3>
              <input
                type="text"
                required
                value={newGroupForm.name}
                onChange={(e) => setNewGroupForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., VIP Oceanfront Owners, Pool Vendors"
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
              />
              <select
                value={newGroupForm.category}
                onChange={(e) =>
                  setNewGroupForm((p) => ({ ...p, category: e.target.value as GroupCategory }))
                }
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
              >
                <option value="owner">Owners</option>
                <option value="guest">Guests</option>
                <option value="cleaner">Cleaners</option>
                <option value="maintenance">Maintenance Techs</option>
                <option value="vendor">Vendors</option>
                <option value="custom">Custom Group</option>
              </select>
              <input
                type="text"
                value={newGroupForm.description}
                onChange={(e) => setNewGroupForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Short description of this group"
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer"
              >
                Create Group
              </button>
            </form>
          </div>

          {/* Right: Group Members + Staff Account Provisioning */}
          <div className="lg:col-span-7 space-y-6">
            {activeGroup && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-extrabold text-sky-950">{activeGroup.name}</h3>
                    <p className="text-xs text-slate-500">{activeGroup.description}</p>
                  </div>
                  {!activeGroup.isSystem && (
                    <button
                      onClick={async () => {
                        await opsApi.deleteGroup(opsToken, activeGroup.id);
                        setSelectedGroupId('');
                        await refreshOpsState();
                        flash('success', `Deleted group "${activeGroup.name}".`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-700 hover:bg-red-50 border border-red-200"
                    >
                      Delete Group
                    </button>
                  )}
                </div>

                {/* Members List */}
                <div className="space-y-2">
                  {activeGroup.memberIds.map((staffId) => {
                    const staff = staffAccounts.find((s) => s.id === staffId);
                    if (!staff) return null;
                    return (
                      <div
                        key={staff.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900">{staff.name}</span>
                          <span className="text-slate-500 ml-2">{staff.email}</span>
                          <span className="ml-2 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">
                            {staff.role}
                          </span>
                        </div>
                        <button
                          onClick={async () => {
                            await opsApi.removeGroupMember(opsToken, activeGroup.id, staff.id);
                            await refreshOpsState();
                          }}
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  {activeGroup.customMembers.map((cm) => (
                    <div
                      key={cm.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{cm.name}</span>
                        <span className="text-slate-500 ml-2">{cm.email}</span>
                        <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                          {cm.roleLabel}
                        </span>
                      </div>
                      <button
                        onClick={async () => {
                          await opsApi.removeGroupMember(opsToken, activeGroup.id, cm.id);
                          await refreshOpsState();
                        }}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Member to Group */}
                <form onSubmit={handleAddMemberToGroup} className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAddMemberMode('external')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                        addMemberMode === 'external'
                          ? 'bg-sky-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Add Owner / Guest / Vendor
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddMemberMode('staff')}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold ${
                        addMemberMode === 'staff'
                          ? 'bg-sky-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Link Staff Login Account
                    </button>
                  </div>

                  {addMemberMode === 'staff' ? (
                    <div className="flex gap-2">
                      <select
                        value={memberStaffId}
                        onChange={(e) => setMemberStaffId(e.target.value)}
                        className="flex-1 text-xs border border-slate-300 rounded-xl px-3 py-2"
                      >
                        <option value="">Select staff member...</option>
                        {staffAccounts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.role})
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Full name"
                        value={externalMemberForm.name}
                        onChange={(e) =>
                          setExternalMemberForm((p) => ({ ...p, name: e.target.value }))
                        }
                        className="text-xs border border-slate-300 rounded-xl px-2.5 py-2"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Email"
                        value={externalMemberForm.email}
                        onChange={(e) =>
                          setExternalMemberForm((p) => ({ ...p, email: e.target.value }))
                        }
                        className="text-xs border border-slate-300 rounded-xl px-2.5 py-2"
                      />
                      <input
                        type="text"
                        placeholder="Label (Vendor/Owner)"
                        value={externalMemberForm.roleLabel}
                        onChange={(e) =>
                          setExternalMemberForm((p) => ({ ...p, roleLabel: e.target.value }))
                        }
                        className="text-xs border border-slate-300 rounded-xl px-2.5 py-2"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold"
                      >
                        Add Contact
                      </button>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* Create Cleaner / Maintenance Tech Login Account */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
              <div>
                <h3 className="text-sm font-extrabold text-sky-950 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#cf7166]" />
                  Cleaner & Maintenance Staff Login Accounts ({fieldStaff.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Staff members sign into the dedicated Staff Portal to view their own calendar, tasks, messaging, and notifications.
                </p>
              </div>

              <div className="space-y-2">
                {fieldStaff.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{s.name}</span>
                      <span className="text-slate-500 ml-2">{s.email}</span>
                      <span className="ml-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                        {s.role}
                      </span>
                      {s.specialty && (
                        <span className="ml-1.5 text-[11px] text-slate-600">• {s.specialty}</span>
                      )}
                    </div>
                    <button
                      onClick={async () => {
                        await opsApi.toggleStaffActive(opsToken, s.id, !s.active);
                        await Promise.all([refreshOpsState(), refreshDirectory()]);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        s.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {s.active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleCreateStaff}
                className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Staff Full Name"
                  value={newStaffForm.name}
                  onChange={(e) => setNewStaffForm((p) => ({ ...p, name: e.target.value }))}
                  className="text-xs border border-slate-300 rounded-xl px-3 py-2"
                />
                <input
                  type="email"
                  required
                  placeholder="Staff Login Email"
                  value={newStaffForm.email}
                  onChange={(e) => setNewStaffForm((p) => ({ ...p, email: e.target.value }))}
                  className="text-xs border border-slate-300 rounded-xl px-3 py-2"
                />
                <select
                  value={newStaffForm.role}
                  onChange={(e) =>
                    setNewStaffForm((p) => ({ ...p, role: e.target.value as OpsStaffRole }))
                  }
                  className="text-xs border border-slate-300 rounded-xl px-3 py-2"
                >
                  <option value="cleaner">Cleaner</option>
                  <option value="maintenance">Maintenance Tech</option>
                  <option value="admin">Property Manager</option>
                </select>
                <input
                  type="text"
                  placeholder="Specialty (e.g., HVAC, Deep Turnover)"
                  value={newStaffForm.specialty}
                  onChange={(e) => setNewStaffForm((p) => ({ ...p, specialty: e.target.value }))}
                  className="text-xs border border-slate-300 rounded-xl px-3 py-2"
                />
                <input
                  type="password"
                  placeholder="Optional initial password (8+ chars)"
                  value={newStaffForm.password}
                  onChange={(e) => setNewStaffForm((p) => ({ ...p, password: e.target.value }))}
                  className="text-xs border border-slate-300 rounded-xl px-3 py-2"
                />
                <button
                  type="submit"
                  className="py-2 px-4 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white text-xs font-bold cursor-pointer"
                >
                  Create Staff Login
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 6: PROPERTY MANAGER <-> STAFF MESSAGING                   */}
      {/* ================================================================= */}
      {activeSubTab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-4 py-3.5 border-b border-slate-200">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Field Staff Threads
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {fieldStaff.map((s) => {
                const isSelected = selectedThreadStaff?.id === s.id;
                const count = messages.filter((m) => m.threadStaffId === s.id).length;
                return (
                  <button
                    key={s.id}
                    onClick={() => setActiveThreadStaffId(s.id)}
                    className={`w-full text-left p-4 flex items-center justify-between transition ${
                      isSelected ? 'bg-sky-50 border-l-4 border-l-sky-700' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">{s.name}</div>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {s.role} {s.specialty ? `• ${s.specialty}` : ''}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 flex flex-col h-[500px] shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-sky-50/70">
              <h3 className="text-sm font-extrabold text-sky-950">
                {selectedThreadStaff
                  ? `Direct Thread with ${selectedThreadStaff.name}`
                  : 'Select a staff member'}
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {activeThreadMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-12">
                  No messages yet with {selectedThreadStaff?.name}. Send a note below!
                </div>
              ) : (
                activeThreadMessages.map((m) => {
                  const isMine = m.senderRole === 'admin';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-md rounded-2xl px-4 py-2.5 text-xs ${
                          isMine
                            ? 'bg-sky-700 text-white'
                            : 'bg-slate-100 text-slate-800 border border-slate-200'
                        }`}
                      >
                        <div className="font-bold text-[10px] opacity-80 mb-0.5">
                          {m.senderName}
                        </div>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSendPmMessage}
              className="p-3 border-t border-slate-200 flex gap-2 bg-slate-50"
            >
              <input
                type="text"
                value={pmMessageText}
                onChange={(e) => setPmMessageText(e.target.value)}
                placeholder={`Message ${selectedThreadStaff?.name || 'staff'}...`}
                className="flex-1 text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 bg-white"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
