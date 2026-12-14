import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  Calendar,
  FolderOpen,
  CheckSquare,
  FileText,
  Video,
  Mail,
  ExternalLink,
  RefreshCw,
  Upload,
  Share2,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Wrench,
  Sparkles,
  LogOut,
  Users,
  Copy,
  Check,
  Send,
  FolderPlus,
} from 'lucide-react';
import { BookingReservation, OwnerMetric, Property, UserProfile } from '../../types';
import { useGoogleWorkspace } from '../../context/GoogleWorkspaceContext';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  ensureRentalUnitsRootFolder,
  ensureUnitDriveFolder,
  listDriveFolderFiles,
  shareDriveFile,
  uploadFileToDriveFolder,
  deleteDriveFile,
  exportOperationsToGoogleSheet,
  findOrCreateUnitCalendar,
  shareCalendarWithOwner,
  syncReservationToCalendar,
  listCalendarEvents,
  createOwnerContractDoc,
  fetchGoogleDocContent,
  findContractsInDrive,
  ensureTaskList,
  listTasksInList,
  createGoogleTask,
  updateGoogleTaskStatus,
  deleteGoogleTask,
  sendGmailMessage,
  createGoogleMeetSpace,
  DriveFileItem,
  CalendarEventItem,
} from '../../services/googleWorkspaceService';

export type WorkspaceSection =
  | 'sheets'
  | 'calendar'
  | 'drive'
  | 'tasks_gmail'
  | 'docs'
  | 'meet';

interface WorkspaceHubProps {
  properties: Property[];
  reservations: BookingReservation[];
  metrics: OwnerMetric;
  users: UserProfile[];
  currentUser: UserProfile;
  initialSection?: WorkspaceSection;
}

const DEFAULT_STAFF = [
  { name: 'Maria Delgado (Lead Housekeeping)', email: 'maria.cleaning@ocrentalpro.com', role: 'cleaning' as const },
  { name: 'Coastal Turnovers Crew', email: 'turnovers@ocrentalpro.com', role: 'cleaning' as const },
  { name: 'Jake Holloway (HVAC & Maintenance)', email: 'jake.maint@ocrentalpro.com', role: 'maintenance' as const },
  { name: 'Delmarva Handyman & Smart Locks', email: 'dispatch.maint@ocrentalpro.com', role: 'maintenance' as const },
];

export const WorkspaceHub: React.FC<WorkspaceHubProps> = ({
  properties,
  reservations,
  metrics,
  users,
  currentUser,
  initialSection = 'sheets',
}) => {
  const {
    googleUser,
    accessToken,
    needsAuth,
    isLoggingIn,
    authError,
    signIn,
    signOut,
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
    sheetExports,
    addSheetExport,
    meetSpaces,
    addMeetSpace,
    cleaningTaskListId,
    setCleaningTaskListId,
    maintenanceTaskListId,
    setMaintenanceTaskListId,
    workspaceTasks,
    setWorkspaceTasks,
  } = useGoogleWorkspace();

  const visibleProperties =
    currentUser.role === 'owner' && currentUser.assignedPropertyIds
      ? properties.filter((p) => currentUser.assignedPropertyIds?.includes(p.id))
      : properties;

  const [section, setSection] = useState<WorkspaceSection>(initialSection);
  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    visibleProperties[0]?.id || properties[0]?.id || ''
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  // Sheets Export checkboxes
  const [expCheckIns, setExpCheckIns] = useState(true);
  const [expGuestInfo, setExpGuestInfo] = useState(true);
  const [expMetrics, setExpMetrics] = useState(true);
  const [expUnits, setExpUnits] = useState(true);
  const [saveSheetToDrive, setSaveSheetToDrive] = useState(true);

  // Drive state
  const [unitFiles, setUnitFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [shareEmailInput, setShareEmailInput] = useState('');

  // Calendar state
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [calendarOwnerEmail, setCalendarOwnerEmail] = useState('');

  // Tasks & Gmail dispatch state
  const [reqType, setReqType] = useState<'cleaning' | 'maintenance'>('cleaning');
  const [reqUnitId, setReqUnitId] = useState<string>(
    visibleProperties[0]?.id || properties[0]?.id || ''
  );
  const [reqTitle, setReqTitle] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [reqDueDate, setReqDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [assigneeName, setAssigneeName] = useState(DEFAULT_STAFF[0].name);
  const [assigneeEmail, setAssigneeEmail] = useState(DEFAULT_STAFF[0].email);
  const [sendEmailWithTask, setSendEmailWithTask] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(false);

  // Docs contracts state
  const [contractUnitId, setContractUnitId] = useState<string>(
    visibleProperties[0]?.id || properties[0]?.id || ''
  );
  const [contractCommission, setContractCommission] = useState<number>(15);
  const [shareContractWithOwner, setShareContractWithOwner] = useState<boolean>(true);
  const [activeDocPreview, setActiveDocPreview] = useState<{
    title: string;
    contentText: string;
    webViewLink: string;
  } | null>(null);
  const [discoveredDocs, setDiscoveredDocs] = useState<DriveFileItem[]>([]);

  // Meet state
  const [meetTopic, setMeetTopic] = useState('Owner Property Consultation & Walkthrough');
  const [meetInviteEmail, setMeetInviteEmail] = useState('');
  const [copiedUri, setCopiedUri] = useState<string | null>(null);

  const selectedUnit =
    visibleProperties.find((p) => p.id === selectedUnitId) ||
    visibleProperties[0] ||
    properties[0];

  const getOwnerForProperty = useCallback(
    (prop: Property): UserProfile => {
      return (
        users.find((u) => u.id === prop.ownerId) ||
        users.find((u) => u.role === 'owner') ||
        currentUser
      );
    },
    [users, currentUser]
  );

  useEffect(() => {
    if (selectedUnit) {
      const owner = getOwnerForProperty(selectedUnit);
      setCalendarOwnerEmail(owner.email);
      setShareEmailInput(owner.email);
    }
  }, [selectedUnit, getOwnerForProperty]);

  useEffect(() => {
    const firstMatch = DEFAULT_STAFF.find((s) => s.role === reqType);
    if (firstMatch) {
      setAssigneeName(firstMatch.name);
      setAssigneeEmail(firstMatch.email);
    }
  }, [reqType]);

  // Load Drive files whenever unit folder changes
  const refreshUnitDriveFiles = useCallback(
    async (folderId: string) => {
      if (!accessToken) return;
      setLoadingFiles(true);
      try {
        const files = await listDriveFolderFiles(accessToken, folderId);
        setUnitFiles(files);
      } catch (err) {
        setStatusBanner({ type: 'error', message: handleApiError(err) });
      } finally {
        setLoadingFiles(false);
      }
    },
    [accessToken, handleApiError]
  );

  useEffect(() => {
    const folder = unitFolders[selectedUnitId];
    if (accessToken && folder && section === 'drive') {
      refreshUnitDriveFiles(folder.id);
    } else {
      setUnitFiles([]);
    }
  }, [accessToken, selectedUnitId, unitFolders, section, refreshUnitDriveFiles]);

  // Load Calendar events whenever unit calendar is selected
  const refreshUnitCalendarEvents = useCallback(
    async (calendarId: string) => {
      if (!accessToken) return;
      setLoadingEvents(true);
      try {
        const events = await listCalendarEvents(accessToken, calendarId);
        setCalendarEvents(events);
      } catch (err) {
        setStatusBanner({ type: 'error', message: handleApiError(err) });
      } finally {
        setLoadingEvents(false);
      }
    },
    [accessToken, handleApiError]
  );

  useEffect(() => {
    const cal = unitCalendars[selectedUnitId];
    if (accessToken && cal && section === 'calendar') {
      refreshUnitCalendarEvents(cal.id);
    } else {
      setCalendarEvents([]);
    }
  }, [accessToken, selectedUnitId, unitCalendars, section, refreshUnitCalendarEvents]);

  // Load existing Google Docs contracts in Drive
  const loadExistingContracts = useCallback(async () => {
    if (!accessToken) return;
    try {
      const folderId = unitFolders[contractUnitId]?.id;
      const docs = await findContractsInDrive(accessToken, folderId);
      setDiscoveredDocs(docs);
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    }
  }, [accessToken, contractUnitId, unitFolders, handleApiError]);

  useEffect(() => {
    if (accessToken && section === 'docs') {
      loadExistingContracts();
    }
  }, [accessToken, section, loadExistingContracts]);

  // Load live Google Tasks from existing task lists if available
  const refreshTasks = useCallback(async () => {
    if (!accessToken) return;
    if (!cleaningTaskListId && !maintenanceTaskListId) return;
    setLoadingTasks(true);
    try {
      const all: typeof workspaceTasks = [];
      if (cleaningTaskListId) {
        const cleanTasks = await listTasksInList(accessToken, cleaningTaskListId, 'cleaning');
        all.push(...cleanTasks);
      }
      if (maintenanceTaskListId) {
        const maintTasks = await listTasksInList(accessToken, maintenanceTaskListId, 'maintenance');
        all.push(...maintTasks);
      }
      setWorkspaceTasks(all);
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setLoadingTasks(false);
    }
  }, [accessToken, cleaningTaskListId, maintenanceTaskListId, handleApiError, setWorkspaceTasks]);

  // ============================================================================
  // ACTION HANDLERS (All mutating actions require explicit user confirmation)
  // ============================================================================

  const handleExportToSheets = async () => {
    if (!accessToken) return;
    const tabs: string[] = [];
    if (expCheckIns) tabs.push('Check-Ins & Check-Outs');
    if (expGuestInfo) tabs.push('Guest Information');
    if (expMetrics) tabs.push('Performance Metrics');
    if (expUnits) tabs.push('Rental Units Summary');

    const confirmed = await requestConfirmation({
      service: 'Google Sheets',
      title: 'Export Operations Data to Google Sheets?',
      description:
        'This will create a new multi-tab spreadsheet in your Google account populated with current reservations, guest records, and Ocean City performance metrics.',
      details: [
        `Create spreadsheet with ${tabs.length} tab(s): ${tabs.join(', ')}`,
        `Export ${reservations.length} reservation record(s) and ${properties.length} property listing(s)`,
        ...(saveSheetToDrive
          ? ['Save spreadsheet inside your "/Rental Units" folder in Google Drive']
          : ['Save spreadsheet in your Google Drive root']),
      ],
      confirmLabel: 'Create Google Sheet',
    });
    if (!confirmed) return;

    setBusyAction('sheets_export');
    setStatusBanner(null);
    try {
      let folderId = rootDriveFolder?.id;
      if (saveSheetToDrive && !folderId) {
        const root = await ensureRentalUnitsRootFolder(accessToken);
        setRootDriveFolder(root);
        folderId = root.id;
      }

      const result = await exportOperationsToGoogleSheet(
        accessToken,
        reservations,
        metrics,
        visibleProperties,
        {
          includeCheckInsOuts: expCheckIns,
          includeGuestInfo: expGuestInfo,
          includeMetrics: expMetrics,
          includeUnitSummary: expUnits,
          folderId: saveSheetToDrive ? folderId : undefined,
        }
      );

      addSheetExport(result);
      setStatusBanner({
        type: 'success',
        message: `Created "${result.title}" with ${result.tabsCreated.length} tabs in Google Sheets.`,
        linkUrl: result.spreadsheetUrl,
        linkLabel: 'Open in Google Sheets',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleProvisionAllDriveFolders = async () => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      service: 'Google Drive',
      title: 'Create /Rental Units Folder Hierarchy?',
      description:
        'This will check for (or create) the "/Rental Units" folder in Google Drive and create a dedicated subfolder for each rental unit.',
      details: visibleProperties.map((p) => `/Rental Units/${p.title}`),
      confirmLabel: 'Create Unit Folders',
    });
    if (!confirmed) return;

    setBusyAction('drive_provision_all');
    setStatusBanner(null);
    try {
      const root = await ensureRentalUnitsRootFolder(accessToken);
      setRootDriveFolder(root);

      for (const prop of visibleProperties) {
        const { unitFolder } = await ensureUnitDriveFolder(accessToken, prop.title, root.id);
        setUnitFolder(prop.id, unitFolder);
      }

      setStatusBanner({
        type: 'success',
        message: `Provisioned "/Rental Units" and ${visibleProperties.length} unit subfolder(s) in Google Drive.`,
        linkUrl: root.webViewLink,
        linkLabel: 'Open /Rental Units in Drive',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleProvisionSingleFolder = async (prop: Property) => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      service: 'Google Drive',
      title: `Create Drive Folder for "${prop.title}"?`,
      description: `Creates or links the folder "/Rental Units/${prop.title}" inside your Google Drive.`,
      details: [
        'Find or create "/Rental Units" root folder',
        `Find or create subfolder "${prop.title}" inside "/Rental Units"`,
      ],
      confirmLabel: 'Create / Connect Folder',
    });
    if (!confirmed) return;

    setBusyAction(`drive_folder_${prop.id}`);
    setStatusBanner(null);
    try {
      const { rootFolder, unitFolder } = await ensureUnitDriveFolder(
        accessToken,
        prop.title,
        rootDriveFolder?.id
      );
      setRootDriveFolder(rootFolder);
      setUnitFolder(prop.id, unitFolder);
      await refreshUnitDriveFiles(unitFolder.id);
      setStatusBanner({
        type: 'success',
        message: `Folder "/Rental Units/${prop.title}" is ready in Google Drive.`,
        linkUrl: unitFolder.webViewLink,
        linkLabel: 'Open Folder in Drive',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadDriveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken || !selectedUnit) return;

    const folder = unitFolders[selectedUnit.id];
    if (!folder) {
      setStatusBanner({
        type: 'error',
        message: 'Please create/connect the unit folder first before uploading files.',
      });
      return;
    }

    const confirmed = await requestConfirmation({
      service: 'Google Drive',
      title: `Upload "${file.name}" to Google Drive?`,
      description: `This file will be uploaded directly to "/Rental Units/${selectedUnit.title}".`,
      details: [
        `File: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`,
        `Destination: /Rental Units/${selectedUnit.title}`,
      ],
      confirmLabel: 'Upload File',
    });
    if (!confirmed) return;

    setBusyAction('drive_upload');
    setStatusBanner(null);
    try {
      const uploaded = await uploadFileToDriveFolder(accessToken, folder.id, file);
      await refreshUnitDriveFiles(folder.id);
      setStatusBanner({
        type: 'success',
        message: `Uploaded "${uploaded.name}" to /Rental Units/${selectedUnit.title}.`,
        linkUrl: uploaded.webViewLink,
        linkLabel: 'View in Drive',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareUnitFolder = async () => {
    if (!accessToken || !selectedUnit || !shareEmailInput.trim()) return;
    const folder = unitFolders[selectedUnit.id];
    if (!folder) return;

    const confirmed = await requestConfirmation({
      service: 'Google Drive',
      title: `Share "/Rental Units/${selectedUnit.title}"?`,
      description: `Grant viewer access to ${shareEmailInput.trim()} for this rental unit's Drive folder.`,
      details: [
        `Folder: /Rental Units/${selectedUnit.title}`,
        `Recipient: ${shareEmailInput.trim()} (Viewer)`,
        'Google Drive will notify the owner via email',
      ],
      confirmLabel: 'Share Folder',
    });
    if (!confirmed) return;

    setBusyAction('drive_share');
    setStatusBanner(null);
    try {
      await shareDriveFile(accessToken, folder.id, shareEmailInput.trim(), 'reader');
      setStatusBanner({
        type: 'success',
        message: `Shared "/Rental Units/${selectedUnit.title}" with ${shareEmailInput.trim()}.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteDriveFile = async (file: DriveFileItem) => {
    if (!accessToken || !selectedUnit) return;
    const confirmed = await requestConfirmation({
      service: 'Google Drive',
      title: `Delete "${file.name}" from Google Drive?`,
      description: 'This permanently deletes the file from your Google Drive unit folder.',
      details: [`File: ${file.name}`, `Folder: /Rental Units/${selectedUnit.title}`],
      confirmLabel: 'Delete File',
      destructive: true,
    });
    if (!confirmed) return;

    setBusyAction(`delete_file_${file.id}`);
    setStatusBanner(null);
    try {
      await deleteDriveFile(accessToken, file.id);
      const folder = unitFolders[selectedUnit.id];
      if (folder) await refreshUnitDriveFiles(folder.id);
      setStatusBanner({ type: 'success', message: `Deleted "${file.name}" from Google Drive.` });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleProvisionAndSyncUnitCalendar = async (prop: Property, shareWithOwner: boolean) => {
    if (!accessToken) return;
    const propReservations = reservations.filter((r) => r.propertyId === prop.id);
    const ownerEmail = calendarOwnerEmail.trim() || getOwnerForProperty(prop).email;

    const confirmed = await requestConfirmation({
      service: 'Google Calendar',
      title: `Sync Calendar for "${prop.title}"?`,
      description:
        'Creates (or connects) a dedicated Google Calendar for this rental unit and adds all current bookings so the owner can view every reservation.',
      details: [
        `Calendar Name: "OC Rental Pro - ${prop.title}"`,
        `Sync ${propReservations.length} booking event(s) (4:00 PM check-in to 10:00 AM check-out)`,
        ...(shareWithOwner && ownerEmail
          ? [`Share calendar read access with owner: ${ownerEmail}`]
          : []),
      ],
      confirmLabel: 'Sync Unit Calendar',
    });
    if (!confirmed) return;

    setBusyAction(`cal_sync_${prop.id}`);
    setStatusBanner(null);
    try {
      const cal = await findOrCreateUnitCalendar(accessToken, prop);
      setUnitCalendar(prop.id, cal);

      for (const res of propReservations) {
        await syncReservationToCalendar(accessToken, cal.id, res);
      }

      if (shareWithOwner && ownerEmail) {
        try {
          await shareCalendarWithOwner(accessToken, cal.id, ownerEmail);
        } catch {
          // Non-fatal if sharing to a non-Google/invalid demo email
        }
      }

      if (prop.id === selectedUnitId) {
        await refreshUnitCalendarEvents(cal.id);
      }

      setStatusBanner({
        type: 'success',
        message: `Synced ${propReservations.length} booking(s) to Google Calendar "OC Rental Pro - ${prop.title}".`,
        linkUrl: cal.openUrl,
        linkLabel: 'Open in Google Calendar',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncAllUnitCalendars = async () => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      service: 'Google Calendar',
      title: `Create & Sync Calendars for All ${visibleProperties.length} Units?`,
      description:
        'Provisions a dedicated Google Calendar for each rental unit and syncs all bookings into each unit calendar.',
      details: visibleProperties.map((p) => {
        const count = reservations.filter((r) => r.propertyId === p.id).length;
        return `"OC Rental Pro - ${p.title}" (${count} booking${count === 1 ? '' : 's'})`;
      }),
      confirmLabel: 'Sync All Unit Calendars',
    });
    if (!confirmed) return;

    setBusyAction('cal_sync_all');
    setStatusBanner(null);
    try {
      let totalEvents = 0;
      for (const prop of visibleProperties) {
        const cal = await findOrCreateUnitCalendar(accessToken, prop);
        setUnitCalendar(prop.id, cal);
        const propReservations = reservations.filter((r) => r.propertyId === prop.id);
        for (const res of propReservations) {
          await syncReservationToCalendar(accessToken, cal.id, res);
          totalEvents += 1;
        }
      }
      setStatusBanner({
        type: 'success',
        message: `Provisioned ${visibleProperties.length} unit calendar(s) and synced ${totalEvents} booking event(s).`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleInitTaskListsAndLoad = async () => {
    if (!accessToken) return;
    const confirmed = await requestConfirmation({
      service: 'Google Tasks',
      title: 'Connect Cleaning & Maintenance Task Lists?',
      description:
        'Finds or creates two dedicated lists in your Google Tasks ("OC Rental Pro - Cleaning Requests" and "OC Rental Pro - Maintenance Requests") and loads existing tasks.',
      details: [
        'Task List 1: OC Rental Pro - Cleaning Requests',
        'Task List 2: OC Rental Pro - Maintenance Requests',
      ],
      confirmLabel: 'Connect Task Lists',
    });
    if (!confirmed) return;

    setBusyAction('tasks_init');
    setStatusBanner(null);
    try {
      const cleanList = await ensureTaskList(accessToken, 'OC Rental Pro - Cleaning Requests');
      const maintList = await ensureTaskList(accessToken, 'OC Rental Pro - Maintenance Requests');
      setCleaningTaskListId(cleanList.id);
      setMaintenanceTaskListId(maintList.id);

      const [cleanTasks, maintTasks] = await Promise.all([
        listTasksInList(accessToken, cleanList.id, 'cleaning'),
        listTasksInList(accessToken, maintList.id, 'maintenance'),
      ]);
      setWorkspaceTasks([...cleanTasks, ...maintTasks]);
      setStatusBanner({
        type: 'success',
        message: `Connected Google Tasks (${cleanTasks.length} cleaning, ${maintTasks.length} maintenance tasks loaded).`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitServiceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !reqTitle.trim()) return;
    const prop = properties.find((p) => p.id === reqUnitId) || visibleProperties[0];
    if (!prop) return;

    const listName =
      reqType === 'cleaning'
        ? 'OC Rental Pro - Cleaning Requests'
        : 'OC Rental Pro - Maintenance Requests';

    const confirmed = await requestConfirmation({
      service: sendEmailWithTask ? 'Google Tasks + Gmail' : 'Google Tasks',
      title: `Create ${reqType === 'cleaning' ? 'Cleaning' : 'Maintenance'} Request?`,
      description: sendEmailWithTask
        ? 'This will add a new task to Google Tasks AND send a dispatch email via your Gmail account to the assigned team member.'
        : 'This will add a new task to your Google Tasks list.',
      details: [
        `Google Tasks List: ${listName}`,
        `Task: [${prop.title}] ${reqTitle.trim()} (Due: ${reqDueDate})`,
        ...(sendEmailWithTask && assigneeEmail.trim()
          ? [`Send Gmail dispatch to: ${assigneeName} <${assigneeEmail.trim()}>`]
          : []),
      ],
      confirmLabel: sendEmailWithTask ? 'Create Task & Send Email' : 'Create Google Task',
    });
    if (!confirmed) return;

    setBusyAction('task_create');
    setStatusBanner(null);
    try {
      let targetListId = reqType === 'cleaning' ? cleaningTaskListId : maintenanceTaskListId;
      if (!targetListId) {
        const list = await ensureTaskList(accessToken, listName);
        targetListId = list.id;
        if (reqType === 'cleaning') setCleaningTaskListId(list.id);
        else setMaintenanceTaskListId(list.id);
      }

      const taskTitle = `[${prop.title}] ${reqTitle.trim()}`;
      const taskNotes = [
        `Category: ${reqType === 'cleaning' ? 'Cleaning / Turnover' : 'Maintenance / Repair'}`,
        `Unit Address: ${prop.streetAddress}, Ocean City, MD`,
        `Assigned To: ${assigneeName} (${assigneeEmail})`,
        `Requested By: ${currentUser.name}`,
        reqNotes.trim() ? `Details: ${reqNotes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const createdTask = await createGoogleTask(accessToken, targetListId, {
        title: taskTitle,
        notes: taskNotes,
        dueDate: reqDueDate,
      });

      setWorkspaceTasks((prev) => [
        { ...createdTask, taskListId: targetListId!, category: reqType },
        ...prev,
      ]);

      let emailNote = '';
      if (sendEmailWithTask && assigneeEmail.trim()) {
        await sendGmailMessage(accessToken, {
          to: assigneeEmail.trim(),
          subject: `[OC Rental Pro ${reqType === 'cleaning' ? 'Cleaning' : 'Maintenance'} Dispatch] ${prop.title} — ${reqTitle.trim()}`,
          body: [
            `Hello ${assigneeName},`,
            '',
            `A new ${reqType} request has been assigned to you via OC Rental Pro:`,
            '',
            `Property: ${prop.title}`,
            `Address: ${prop.streetAddress}, Ocean City, MD`,
            `Task: ${reqTitle.trim()}`,
            `Target Due Date: ${reqDueDate}`,
            `Instructions: ${reqNotes.trim() || 'Standard Ocean City turnover/service checklist.'}`,
            '',
            `This request is also tracked in Google Tasks under "${listName}".`,
            '',
            '— OC Rental Pro Dispatch Team (410) 289-PROS',
          ].join('\n'),
        });
        emailNote = ` and emailed ${assigneeEmail.trim()} via Gmail`;
      }

      setReqTitle('');
      setReqNotes('');
      setStatusBanner({
        type: 'success',
        message: `Added task to "${listName}"${emailNote}.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleTask = async (task: (typeof workspaceTasks)[number]) => {
    if (!accessToken || !task.taskListId) return;
    const nextCompleted = task.status !== 'completed';
    const confirmed = await requestConfirmation({
      service: 'Google Tasks',
      title: nextCompleted ? 'Mark Task Complete?' : 'Reopen Task?',
      description: `Update status of "${task.title}" in Google Tasks.`,
      confirmLabel: nextCompleted ? 'Mark Complete' : 'Mark Incomplete',
    });
    if (!confirmed) return;

    setBusyAction(`task_toggle_${task.id}`);
    try {
      const updated = await updateGoogleTaskStatus(
        accessToken,
        task.taskListId,
        task.id,
        nextCompleted
      );
      setWorkspaceTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...updated, taskListId: task.taskListId, category: task.category } : t
        )
      );
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteTask = async (task: (typeof workspaceTasks)[number]) => {
    if (!accessToken || !task.taskListId) return;
    const confirmed = await requestConfirmation({
      service: 'Google Tasks',
      title: 'Delete Google Task?',
      description: `Permanently delete "${task.title}" from Google Tasks?`,
      confirmLabel: 'Delete Task',
      destructive: true,
    });
    if (!confirmed) return;

    setBusyAction(`task_del_${task.id}`);
    try {
      await deleteGoogleTask(accessToken, task.taskListId, task.id);
      setWorkspaceTasks((prev) => prev.filter((t) => t.id !== task.id));
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateContractDoc = async () => {
    if (!accessToken) return;
    const prop = properties.find((p) => p.id === contractUnitId) || visibleProperties[0];
    if (!prop) return;
    const owner = getOwnerForProperty(prop);

    const confirmed = await requestConfirmation({
      service: 'Google Docs + Drive',
      title: `Generate Management Contract in Google Docs?`,
      description:
        'Creates a formatted OC Rental Pro Property Management Agreement in Google Docs, files it into the unit Drive folder, and displays it inside the Owner Portal.',
      details: [
        `Document: Management Agreement - ${prop.title} (${owner.name})`,
        `Commission Rate: ${contractCommission}% Full-Service Management`,
        `Folder: /Rental Units/${prop.title}`,
        ...(shareContractWithOwner ? [`Share Doc with Owner: ${owner.email}`] : []),
      ],
      confirmLabel: 'Create Google Doc Contract',
    });
    if (!confirmed) return;

    setBusyAction('doc_create');
    setStatusBanner(null);
    try {
      let folder = unitFolders[prop.id];
      if (!folder) {
        const provisioned = await ensureUnitDriveFolder(
          accessToken,
          prop.title,
          rootDriveFolder?.id
        );
        setRootDriveFolder(provisioned.rootFolder);
        setUnitFolder(prop.id, provisioned.unitFolder);
        folder = provisioned.unitFolder;
      }

      const contract = await createOwnerContractDoc(
        accessToken,
        prop,
        owner,
        contractCommission,
        folder.id
      );

      if (shareContractWithOwner && owner.email) {
        try {
          await shareDriveFile(accessToken, contract.documentId, owner.email, 'commenter');
        } catch {
          // Non-fatal if sharing to placeholder owner address
        }
      }

      setUnitContract(prop.id, contract);
      setActiveDocPreview({
        title: contract.title,
        contentText: contract.contentText || '',
        webViewLink: contract.webViewLink,
      });
      await loadExistingContracts();

      setStatusBanner({
        type: 'success',
        message: `Created "${contract.title}" in Google Docs and linked it to the Owner Portal.`,
        linkUrl: contract.webViewLink,
        linkLabel: 'Open in Google Docs',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadDocPreview = async (docId: string) => {
    if (!accessToken) return;
    setBusyAction(`doc_load_${docId}`);
    setStatusBanner(null);
    try {
      const content = await fetchGoogleDocContent(accessToken, docId);
      setActiveDocPreview(content);
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateMeet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    const confirmed = await requestConfirmation({
      service: meetInviteEmail.trim() ? 'Google Meet + Gmail' : 'Google Meet',
      title: 'Create Google Meet Video Room?',
      description: meetInviteEmail.trim()
        ? `Creates a live Google Meet space and emails the join link to ${meetInviteEmail.trim()}.`
        : 'Creates a live Google Meet video space for owner consultations or property walkthroughs.',
      details: [
        `Topic: ${meetTopic || 'OC Rental Pro Meeting'}`,
        `Unit: ${selectedUnit?.title || 'General Portfolio'}`,
        ...(meetInviteEmail.trim() ? [`Email Meet link via Gmail to: ${meetInviteEmail.trim()}`] : []),
      ],
      confirmLabel: 'Create Google Meet Link',
    });
    if (!confirmed) return;

    setBusyAction('meet_create');
    setStatusBanner(null);
    try {
      const space = await createGoogleMeetSpace(accessToken, {
        topic: meetTopic || 'OC Rental Pro Meeting',
        unitName: selectedUnit?.title,
      });
      addMeetSpace(space);

      let emailInfo = '';
      if (meetInviteEmail.trim()) {
        await sendGmailMessage(accessToken, {
          to: meetInviteEmail.trim(),
          subject: `Google Meet Invite: ${space.topic} — OC Rental Pro`,
          body: [
            'Hello,',
            '',
            `You have been invited to an OC Rental Pro Google Meet session regarding ${selectedUnit?.title || 'your Ocean City rental'}:`,
            '',
            `Topic: ${space.topic}`,
            `Join Google Meet: ${space.meetingUri}`,
            `Meeting Code: ${space.meetingCode}`,
            '',
            '— OC Rental Pro Management Team',
          ].join('\n'),
        });
        emailInfo = ` and emailed invite to ${meetInviteEmail.trim()}`;
        setMeetInviteEmail('');
      }

      setStatusBanner({
        type: 'success',
        message: `Google Meet room created (${space.meetingCode})${emailInfo}.`,
        linkUrl: space.meetingUri,
        linkLabel: 'Join Google Meet',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: handleApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedUri(text);
    setTimeout(() => setCopiedUri(null), 2000);
  };

  const sections: { id: WorkspaceSection; label: string; icon: React.ElementType; badge?: string }[] = [
    { id: 'sheets', label: 'Sheets Export', icon: FileSpreadsheet },
    { id: 'calendar', label: 'Unit Calendars', icon: Calendar },
    { id: 'drive', label: 'Drive Folders', icon: FolderOpen },
    { id: 'tasks_gmail', label: 'Tasks & Gmail', icon: CheckSquare },
    { id: 'docs', label: 'Docs Contracts', icon: FileText },
    { id: 'meet', label: 'Google Meet', icon: Video },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-100">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-900 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
              Google Workspace Integration
            </span>
            <span className="text-xs text-slate-400">
              • Drive • Docs • Sheets • Calendar • Tasks • Gmail • Meet
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-sky-950 font-['Outfit'] mt-1">
            Property Operations Workspace Hub
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm">
            Export operational spreadsheets, sync per-unit owner calendars, organize /Rental Units folders, dispatch cleaning & maintenance tasks via email, and manage owner contracts in Google Docs.
          </p>
        </div>

        {/* Auth Status / Sign-In Control */}
        <div className="flex items-center space-x-3 shrink-0">
          {needsAuth || !accessToken ? (
            <GoogleSignInButton onClick={signIn} loading={isLoggingIn} />
          ) : (
            <div className="flex items-center space-x-3 bg-white border border-sky-200 rounded-2xl px-3.5 py-2 shadow-xs">
              {googleUser?.photoURL ? (
                <img
                  src={googleUser.photoURL}
                  alt={googleUser.displayName || 'Google account'}
                  className="w-8 h-8 rounded-full object-cover border border-sky-200"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-sky-700 text-white flex items-center justify-center font-bold text-xs">
                  {(googleUser?.email || 'G')[0].toUpperCase()}
                </div>
              )}
              <div className="text-xs">
                <span className="font-bold text-sky-950 block leading-tight">
                  {googleUser?.displayName || 'Google Connected'}
                </span>
                <span className="text-[11px] text-slate-500">{googleUser?.email}</span>
              </div>
              <button
                onClick={signOut}
                className="p-2 rounded-xl bg-slate-100 hover:bg-[#fbf1ef] text-slate-600 hover:text-[#b8594e] transition cursor-pointer"
                title="Sign out of Google Workspace"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Auth Error Banner */}
      {authError && (
        <div className="p-4 rounded-2xl bg-[#fbf1ef] border border-[#f2d1cb] text-[#8e3c33] text-xs font-semibold flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-[#b8594e] shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      {/* Action Feedback Banner */}
      {statusBanner && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-[#fbf1ef] border-[#f2d1cb] text-[#8e3c33]'
          }`}
        >
          <div className="flex items-center space-x-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#b8594e] shrink-0" />
            )}
            <span>{statusBanner.message}</span>
          </div>
          {statusBanner.linkUrl && (
            <a
              href={statusBanner.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs shrink-0"
            >
              <span>{statusBanner.linkLabel || 'Open'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Sign-In Gate when not connected */}
      {needsAuth || !accessToken ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-sky-200 shadow-sm text-center max-w-3xl mx-auto space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center mx-auto">
            <FolderOpen className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-sky-950 font-['Outfit']">
              Connect Your Google Workspace Account
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              Sign in with Google to activate live exports to Google Sheets, per-unit Google Calendars shared with owners, <code className="bg-sky-50 px-1.5 py-0.5 rounded text-sky-900">/Rental Units/&lt;unit name&gt;</code> folders in Drive, Google Tasks & Gmail dispatch for cleaning/maintenance, Google Docs management agreements, and Google Meet rooms.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left text-xs pt-2">
            {[
              { icon: FileSpreadsheet, title: 'Google Sheets', desc: 'Check-ins, guests & metrics' },
              { icon: Calendar, title: 'Google Calendar', desc: 'Per-unit owner calendars' },
              { icon: FolderOpen, title: 'Google Drive', desc: '/Rental Units/<unit name>' },
              { icon: CheckSquare, title: 'Tasks & Gmail', desc: 'Cleaning & repair dispatch' },
              { icon: FileText, title: 'Google Docs', desc: 'Owner management contracts' },
              { icon: Video, title: 'Google Meet', desc: 'Instant video walkthroughs' },
              { icon: Mail, title: 'Gmail Dispatch', desc: 'Alert assigned technicians' },
              { icon: Users, title: 'Owner Access', desc: 'Shared docs & calendars' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="p-3 rounded-2xl bg-sky-50/60 border border-sky-100">
                  <Icon className="w-4 h-4 text-sky-700 mb-1.5" />
                  <span className="font-bold text-sky-950 block">{item.title}</span>
                  <span className="text-[11px] text-slate-500">{item.desc}</span>
                </div>
              );
            })}
          </div>

          <div className="pt-2">
            <GoogleSignInButton onClick={signIn} loading={isLoggingIn} />
          </div>
        </div>
      ) : (
        <>
          {/* Section Navigation Pills */}
          <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-sky-100 shadow-xs">
            {sections.map((s) => {
              const Icon = s.icon;
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setSection(s.id);
                    setStatusBanner(null);
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition cursor-pointer ${
                    active
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'text-sky-900 hover:bg-sky-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* ============================================================== */}
          {/* 1. GOOGLE SHEETS EXPORT                                        */}
          {/* ============================================================== */}
          {section === 'sheets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-5">
                <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-lg font-extrabold text-sky-950 font-['Outfit'] flex items-center space-x-2">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                      <span>Export Operations & Metrics to Google Sheets</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Generates a formatted multi-tab Google Spreadsheet with check-ins, check-outs, guest contact records, and revenue KPIs.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="flex items-start space-x-3 p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expCheckIns}
                      onChange={(e) => setExpCheckIns(e.target.checked)}
                      className="mt-0.5 accent-sky-700"
                    />
                    <div>
                      <span className="font-bold text-sky-950 block">Check-Ins & Check-Outs</span>
                      <span className="text-[11px] text-slate-500">
                        {reservations.length} stays with dates, door PINs, parking & channel
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expGuestInfo}
                      onChange={(e) => setExpGuestInfo(e.target.checked)}
                      className="mt-0.5 accent-sky-700"
                    />
                    <div>
                      <span className="font-bold text-sky-950 block">Guest Information</span>
                      <span className="text-[11px] text-slate-500">
                        Names, emails, phones, party sizes, add-ons & payments
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expMetrics}
                      onChange={(e) => setExpMetrics(e.target.checked)}
                      className="mt-0.5 accent-sky-700"
                    />
                    <div>
                      <span className="font-bold text-sky-950 block">Performance Metrics</span>
                      <span className="text-[11px] text-slate-500">
                        YTD revenue, occupancy ({metrics.occupancyRate}%), ADR, RevPAR & payouts
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-3.5 rounded-2xl bg-sky-50/50 border border-sky-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expUnits}
                      onChange={(e) => setExpUnits(e.target.checked)}
                      className="mt-0.5 accent-sky-700"
                    />
                    <div>
                      <span className="font-bold text-sky-950 block">Rental Units Summary</span>
                      <span className="text-[11px] text-slate-500">
                        {visibleProperties.length} properties, licenses, rates & ratings
                      </span>
                    </div>
                  </label>
                </div>

                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveSheetToDrive}
                    onChange={(e) => setSaveSheetToDrive(e.target.checked)}
                    className="accent-sky-700"
                  />
                  <span>Save exported spreadsheet inside Google Drive <strong className="text-sky-900">/Rental Units</strong> folder</span>
                </label>

                <button
                  onClick={handleExportToSheets}
                  disabled={busyAction === 'sheets_export'}
                  className="w-full py-3.5 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-2xl shadow-sm transition flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'sheets_export' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4" />
                  )}
                  <span>
                    {busyAction === 'sheets_export'
                      ? 'Exporting to Google Sheets...'
                      : 'Export Selected Data to Google Sheets'}
                  </span>
                </button>
              </div>

              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <h3 className="font-bold text-sm text-sky-950 font-['Outfit']">
                  Recent Google Sheets Exports ({sheetExports.length})
                </h3>
                {sheetExports.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-sky-50/50 border border-sky-100 text-xs text-slate-500">
                    No spreadsheets exported in this session yet. Click export to create your first live Google Sheet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sheetExports.map((exp) => (
                      <div
                        key={exp.spreadsheetId}
                        className="p-4 rounded-2xl bg-sky-50/60 border border-sky-100 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-xs text-sky-950">{exp.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Exported at {exp.createdAt} • {exp.tabsCreated.join(', ')}
                            </p>
                          </div>
                        </div>
                        <a
                          href={exp.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center space-x-1.5 text-xs font-bold text-sky-700 hover:text-sky-900"
                        >
                          <span>Open in Google Sheets</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 2. PER-UNIT GOOGLE CALENDARS                                   */}
          {/* ============================================================== */}
          {section === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-extrabold text-sky-950 font-['Outfit']">
                      Rental Unit Calendars
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Dedicated Google Calendar per unit, shared with property owners
                    </p>
                  </div>
                  <button
                    onClick={handleSyncAllUnitCalendars}
                    disabled={busyAction === 'cal_sync_all'}
                    className="px-3 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'cal_sync_all' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Sync All Units</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {visibleProperties.map((prop) => {
                    const cal = unitCalendars[prop.id];
                    const bookingCount = reservations.filter((r) => r.propertyId === prop.id).length;
                    const isSelected = prop.id === selectedUnitId;
                    return (
                      <div
                        key={prop.id}
                        onClick={() => setSelectedUnitId(prop.id)}
                        className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-sky-50 border-sky-400 ring-1 ring-sky-400'
                            : 'bg-white border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-sky-950 line-clamp-1">
                            {prop.title}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              cal
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {cal ? 'Connected' : 'Not Synced'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5">
                          <span>{bookingCount} booking(s) in system</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedUnitId(prop.id);
                              handleProvisionAndSyncUnitCalendar(prop, true);
                            }}
                            disabled={busyAction === `cal_sync_${prop.id}`}
                            className="font-bold text-sky-700 hover:text-sky-900 cursor-pointer"
                          >
                            {busyAction === `cal_sync_${prop.id}` ? 'Syncing...' : 'Sync Now →'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-5">
                {selectedUnit && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                          Selected Unit Calendar
                        </span>
                        <h3 className="font-extrabold text-base text-sky-950 font-['Outfit']">
                          {selectedUnit.title}
                        </h3>
                      </div>

                      {unitCalendars[selectedUnit.id] && (
                        <a
                          href={unitCalendars[selectedUnit.id].openUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs rounded-xl inline-flex items-center space-x-1.5"
                        >
                          <Calendar className="w-3.5 h-3.5 text-sky-700" />
                          <span>Open in Google Calendar</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {/* Owner Share & Sync Controls */}
                    <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-3">
                      <label className="text-[11px] font-bold text-sky-950 block">
                        Owner Email for Shared Calendar Access (View Bookings)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          value={calendarOwnerEmail}
                          onChange={(e) => setCalendarOwnerEmail(e.target.value)}
                          placeholder="owner@example.com"
                          className="flex-1 px-3 py-2 bg-white border border-sky-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                        />
                        <button
                          onClick={() => handleProvisionAndSyncUnitCalendar(selectedUnit, true)}
                          disabled={busyAction === `cal_sync_${selectedUnit.id}`}
                          className="px-4 py-2 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {busyAction === `cal_sync_${selectedUnit.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5" />
                          )}
                          <span>Sync Bookings & Share with Owner</span>
                        </button>
                      </div>
                    </div>

                    {/* Live Google Calendar Events List */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Live Google Calendar Events
                        </h4>
                        {unitCalendars[selectedUnit.id] && (
                          <button
                            onClick={() => refreshUnitCalendarEvents(unitCalendars[selectedUnit.id].id)}
                            className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center space-x-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Refresh</span>
                          </button>
                        )}
                      </div>

                      {!unitCalendars[selectedUnit.id] ? (
                        <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                          Click <strong>Sync Bookings & Share with Owner</strong> above to create this unit&apos;s Google Calendar and push all current bookings.
                        </div>
                      ) : loadingEvents ? (
                        <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center space-x-2">
                          <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                          <span>Loading events from Google Calendar...</span>
                        </div>
                      ) : calendarEvents.length === 0 ? (
                        <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                          Calendar created! No booking events found yet for this unit.
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                          {calendarEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="p-3.5 rounded-2xl bg-white border border-slate-200 flex items-start justify-between gap-3 text-xs"
                            >
                              <div className="space-y-0.5">
                                <p className="font-bold text-sky-950">{ev.summary}</p>
                                <p className="text-[11px] text-slate-500">
                                  {(ev.start.dateTime || ev.start.date || '').slice(0, 10)} →{' '}
                                  {(ev.end.dateTime || ev.end.date || '').slice(0, 10)}
                                </p>
                              </div>
                              {ev.htmlLink && (
                                <a
                                  href={ev.htmlLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] font-bold text-sky-700 hover:text-sky-900 inline-flex items-center space-x-1 shrink-0"
                                >
                                  <span>View</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 3. GOOGLE DRIVE FOLDERS (/Rental Units/<unit name>)            */}
          {/* ============================================================== */}
          {section === 'drive' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-extrabold text-sky-950 font-['Outfit']">
                      /Rental Units Folders
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Each rental unit gets /Rental Units/&lt;unit name&gt; in Google Drive
                    </p>
                  </div>
                  <button
                    onClick={handleProvisionAllDriveFolders}
                    disabled={busyAction === 'drive_provision_all'}
                    className="px-3 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'drive_provision_all' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FolderPlus className="w-3.5 h-3.5" />
                    )}
                    <span>Create All</span>
                  </button>
                </div>

                {rootDriveFolder && (
                  <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-sky-950">/Rental Units (Root Folder)</span>
                    <a
                      href={rootDriveFolder.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-700 font-bold inline-flex items-center space-x-1"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}

                <div className="space-y-2.5">
                  {visibleProperties.map((prop) => {
                    const folder = unitFolders[prop.id];
                    const isSelected = prop.id === selectedUnitId;
                    return (
                      <div
                        key={prop.id}
                        onClick={() => setSelectedUnitId(prop.id)}
                        className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-sky-50 border-sky-400 ring-1 ring-sky-400'
                            : 'bg-white border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <FolderOpen className="w-4 h-4 text-sky-700 shrink-0" />
                            <span className="font-bold text-xs text-sky-950 truncate">
                              /Rental Units/{prop.title}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              folder
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {folder ? 'Ready' : 'Pending'}
                          </span>
                        </div>
                        {!folder && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedUnitId(prop.id);
                              handleProvisionSingleFolder(prop);
                            }}
                            disabled={busyAction === `drive_folder_${prop.id}`}
                            className="mt-2 text-[11px] font-bold text-[#b8594e] hover:underline cursor-pointer"
                          >
                            {busyAction === `drive_folder_${prop.id}`
                              ? 'Creating folder...'
                              : '+ Provision Unit Folder in Drive'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-5">
                {selectedUnit && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                          Google Drive Unit Folder
                        </span>
                        <h3 className="font-extrabold text-base text-sky-950 font-['Outfit']">
                          /Rental Units/{selectedUnit.title}
                        </h3>
                      </div>

                      <div className="flex items-center space-x-2">
                        {unitFolders[selectedUnit.id] ? (
                          <>
                            <label className="px-3.5 py-2 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{busyAction === 'drive_upload' ? 'Uploading...' : 'Upload File'}</span>
                              <input
                                type="file"
                                className="hidden"
                                onChange={handleUploadDriveFile}
                                disabled={busyAction === 'drive_upload'}
                              />
                            </label>
                            <a
                              href={unitFolders[selectedUnit.id].webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs rounded-xl inline-flex items-center space-x-1.5"
                            >
                              <span>Open Drive</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </>
                        ) : (
                          <button
                            onClick={() => handleProvisionSingleFolder(selectedUnit)}
                            disabled={busyAction === `drive_folder_${selectedUnit.id}`}
                            className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                          >
                            <FolderPlus className="w-3.5 h-3.5" />
                            <span>Create Unit Folder</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {unitFolders[selectedUnit.id] && (
                      <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-100 flex flex-col sm:flex-row gap-2">
                        <input
                          type="email"
                          value={shareEmailInput}
                          onChange={(e) => setShareEmailInput(e.target.value)}
                          placeholder="Share folder with owner email..."
                          className="flex-1 px-3 py-2 bg-white border border-sky-200 rounded-xl text-xs text-slate-900"
                        />
                        <button
                          onClick={handleShareUnitFolder}
                          disabled={busyAction === 'drive_share'}
                          className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share Folder</span>
                        </button>
                      </div>
                    )}

                    {/* Files List */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Files Inside Unit Folder ({unitFiles.length})
                        </h4>
                        {unitFolders[selectedUnit.id] && (
                          <button
                            onClick={() => refreshUnitDriveFiles(unitFolders[selectedUnit.id].id)}
                            className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center space-x-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Refresh</span>
                          </button>
                        )}
                      </div>

                      {!unitFolders[selectedUnit.id] ? (
                        <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                          Provision this unit&apos;s Drive folder to store inspection photos, owner contracts, licenses, and receipts.
                        </div>
                      ) : loadingFiles ? (
                        <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center space-x-2">
                          <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                          <span>Loading Drive files...</span>
                        </div>
                      ) : unitFiles.length === 0 ? (
                        <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                          Folder is empty. Upload property documents or generate a Google Docs Management Agreement for this unit.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {unitFiles.map((f) => (
                            <div
                              key={f.id}
                              className="p-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-sky-950 truncate">{f.name}</p>
                                <p className="text-[11px] text-slate-400">
                                  {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : ''}
                                </p>
                              </div>
                              <div className="flex items-center space-x-2 shrink-0">
                                {f.webViewLink && (
                                  <a
                                    href={f.webViewLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 font-bold text-[11px] hover:bg-sky-100"
                                  >
                                    Open
                                  </a>
                                )}
                                <button
                                  onClick={() => handleDeleteDriveFile(f)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#b8594e] hover:bg-[#fbf1ef] cursor-pointer"
                                  title="Delete file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. GOOGLE TASKS & GMAIL: CLEANING & MAINTENANCE DISPATCH       */}
          {/* ============================================================== */}
          {section === 'tasks_gmail' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* New Request Form */}
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <div className="pb-3 border-b border-slate-100">
                  <h2 className="text-base font-extrabold text-sky-950 font-['Outfit'] flex items-center space-x-2">
                    <Wrench className="w-4 h-4 text-sky-700" />
                    <span>Create Cleaning / Maintenance Request</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Creates a live Google Task and emails the assigned cleaner or maintenance technician via Gmail.
                  </p>
                </div>

                <form onSubmit={handleSubmitServiceRequest} className="space-y-3.5 text-xs">
                  {/* Type Switcher */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setReqType('cleaning')}
                      className={`py-2.5 rounded-xl font-bold border transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                        reqType === 'cleaning'
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-sky-50 text-sky-900 border-sky-200'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Cleaning Request</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReqType('maintenance')}
                      className={`py-2.5 rounded-xl font-bold border transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                        reqType === 'maintenance'
                          ? 'bg-[#cf7166] text-white border-[#cf7166]'
                          : 'bg-[#fbf1ef] text-[#8e3c33] border-[#f2d1cb]'
                      }`}
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Maintenance Request</span>
                    </button>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Rental Unit
                    </label>
                    <select
                      value={reqUnitId}
                      onChange={(e) => setReqUnitId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                    >
                      {visibleProperties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Request Summary *
                    </label>
                    <input
                      type="text"
                      required
                      value={reqTitle}
                      onChange={(e) => setReqTitle(e.target.value)}
                      placeholder={
                        reqType === 'cleaning'
                          ? 'e.g., Full Saturday Turnover & Linen Refresh'
                          : 'e.g., Inspect Balcony Sliding Door Lock & HVAC Filter'
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Assign Staff Preset
                      </label>
                      <select
                        value={assigneeName}
                        onChange={(e) => {
                          const found = DEFAULT_STAFF.find((s) => s.name === e.target.value);
                          setAssigneeName(e.target.value);
                          if (found) setAssigneeEmail(found.email);
                        }}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                      >
                        {DEFAULT_STAFF.filter((s) => s.role === reqType).map((s) => (
                          <option key={s.email} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Target Due Date
                      </label>
                      <input
                        type="date"
                        value={reqDueDate}
                        onChange={(e) => setReqDueDate(e.target.value)}
                        className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Assigned Cleaner / Tech Email (Gmail Dispatch)
                    </label>
                    <input
                      type="email"
                      required={sendEmailWithTask}
                      value={assigneeEmail}
                      onChange={(e) => setAssigneeEmail(e.target.value)}
                      placeholder="tech@ocrentalpro.com"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Detailed Instructions
                    </label>
                    <textarea
                      rows={3}
                      value={reqNotes}
                      onChange={(e) => setReqNotes(e.target.value)}
                      placeholder="Door access notes, supplies needed, checkout timing..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>

                  <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendEmailWithTask}
                      onChange={(e) => setSendEmailWithTask(e.target.checked)}
                      className="accent-sky-700"
                    />
                    <span>Send dispatch email via Gmail to assigned cleaner/technician</span>
                  </label>

                  <button
                    type="submit"
                    disabled={busyAction === 'task_create'}
                    className="w-full py-3 bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'task_create' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {sendEmailWithTask
                        ? 'Add to Google Tasks & Email Assignee'
                        : 'Add to Google Tasks'}
                    </span>
                  </button>
                </form>
              </div>

              {/* Live Google Tasks Queue */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="font-extrabold text-base text-sky-950 font-['Outfit']">
                      Live Google Tasks Queue ({workspaceTasks.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Synced directly with &quot;OC Rental Pro - Cleaning Requests&quot; &amp; &quot;Maintenance Requests&quot;
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    {!cleaningTaskListId && !maintenanceTaskListId ? (
                      <button
                        onClick={handleInitTaskListsAndLoad}
                        disabled={busyAction === 'tasks_init'}
                        className="px-3.5 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                      >
                        {busyAction === 'tasks_init' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckSquare className="w-3.5 h-3.5" />
                        )}
                        <span>Load Google Task Lists</span>
                      </button>
                    ) : (
                      <button
                        onClick={refreshTasks}
                        disabled={loadingTasks}
                        className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs rounded-xl flex items-center space-x-1 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingTasks ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>
                </div>

                {workspaceTasks.length === 0 ? (
                  <div className="p-10 text-center rounded-2xl bg-sky-50/50 border border-sky-100 text-xs text-slate-500">
                    Click <strong>Load Google Task Lists</strong> or submit a cleaning/maintenance request on the left to sync live Google Tasks.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                    {workspaceTasks.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <div
                          key={task.id}
                          className={`p-4 rounded-2xl border transition flex items-start justify-between gap-3 ${
                            done
                              ? 'bg-slate-50 border-slate-200 opacity-75'
                              : 'bg-white border-sky-100'
                          }`}
                        >
                          <div className="flex items-start space-x-3 min-w-0">
                            <button
                              onClick={() => handleToggleTask(task)}
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                                done
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-sky-400 bg-white'
                              }`}
                            >
                              {done && <Check className="w-3.5 h-3.5" />}
                            </button>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                    task.category === 'cleaning'
                                      ? 'bg-sky-100 text-sky-800'
                                      : 'bg-[#fbf1ef] text-[#b8594e]'
                                  }`}
                                >
                                  {task.category || 'task'}
                                </span>
                                {task.due && (
                                  <span className="text-[10px] font-mono text-slate-400">
                                    Due {task.due.slice(0, 10)}
                                  </span>
                                )}
                              </div>
                              <p
                                className={`font-bold text-xs mt-1 ${
                                  done ? 'line-through text-slate-500' : 'text-sky-950'
                                }`}
                              >
                                {task.title}
                              </p>
                              {task.notes && (
                                <p className="text-[11px] text-slate-500 mt-1 whitespace-pre-line">
                                  {task.notes}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteTask(task)}
                            className="p-1.5 text-slate-400 hover:text-[#b8594e] hover:bg-[#fbf1ef] rounded-lg cursor-pointer shrink-0"
                            title="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 5. GOOGLE DOCS: OWNER MANAGEMENT CONTRACTS                     */}
          {/* ============================================================== */}
          {section === 'docs' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-5">
                <div className="pb-3 border-b border-slate-100">
                  <h2 className="text-base font-extrabold text-sky-950 font-['Outfit'] flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-sky-700" />
                    <span>Owner Management Agreements (Google Docs)</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Generate official OC Rental Pro contracts in Google Docs, filed into each unit&apos;s Drive folder and displayed directly inside the Owner Portal.
                  </p>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Rental Property
                    </label>
                    <select
                      value={contractUnitId}
                      onChange={(e) => setContractUnitId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                    >
                      {visibleProperties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Management Commission (%)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={30}
                      value={contractCommission}
                      onChange={(e) => setContractCommission(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 font-semibold"
                    />
                  </div>

                  <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shareContractWithOwner}
                      onChange={(e) => setShareContractWithOwner(e.target.checked)}
                      className="accent-sky-700"
                    />
                    <span>Share contract Google Doc with property owner for review</span>
                  </label>

                  <button
                    onClick={handleCreateContractDoc}
                    disabled={busyAction === 'doc_create'}
                    className="w-full py-3 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'doc_create' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>Create Management Contract in Google Docs</span>
                  </button>
                </div>

                {/* Existing Drive Contracts */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Existing Contracts in Google Drive ({discoveredDocs.length})
                    </span>
                    <button
                      onClick={loadExistingContracts}
                      className="text-xs font-bold text-sky-700 hover:text-sky-900 cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>

                  {discoveredDocs.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No Management Agreement Google Docs found yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {discoveredDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 rounded-xl bg-sky-50/60 border border-sky-100 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-bold text-sky-950 truncate">{doc.name}</span>
                          <div className="flex items-center space-x-2 shrink-0">
                            <button
                              onClick={() => handleLoadDocPreview(doc.id)}
                              className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
                            >
                              Preview
                            </button>
                            {doc.webViewLink && (
                              <a
                                href={doc.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-bold text-[#b8594e] hover:underline"
                              >
                                Docs
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Live Contract Reader */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                      Live Google Docs Contract Viewer
                    </span>
                    <h3 className="font-extrabold text-base text-sky-950 font-['Outfit']">
                      {activeDocPreview?.title || 'Select or Create a Management Agreement'}
                    </h3>
                  </div>
                  {activeDocPreview?.webViewLink && (
                    <a
                      href={activeDocPreview.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl inline-flex items-center space-x-1.5"
                    >
                      <span>Edit in Google Docs</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {activeDocPreview ? (
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 max-h-[480px] overflow-y-auto font-serif text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {activeDocPreview.contentText}
                  </div>
                ) : (
                  <div className="p-12 text-center rounded-2xl bg-sky-50/40 border border-sky-100 text-xs text-slate-500">
                    Create a new Google Docs contract on the left or preview an existing agreement. Created contracts automatically appear in the Owner Portal as well.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 6. GOOGLE MEET: CONSULTATIONS & VIRTUAL INSPECTIONS            */}
          {/* ============================================================== */}
          {section === 'meet' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <div className="pb-3 border-b border-slate-100">
                  <h2 className="text-base font-extrabold text-sky-950 font-['Outfit'] flex items-center space-x-2">
                    <Video className="w-4 h-4 text-sky-700" />
                    <span>Launch Google Meet Room</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Create instant Google Meet spaces for owner onboarding, contract reviews, or live maintenance walkthroughs.
                  </p>
                </div>

                <form onSubmit={handleCreateMeet} className="space-y-3.5 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Meeting Topic
                    </label>
                    <input
                      type="text"
                      required
                      value={meetTopic}
                      onChange={(e) => setMeetTopic(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Related Rental Unit
                    </label>
                    <select
                      value={selectedUnitId}
                      onChange={(e) => setSelectedUnitId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                    >
                      {visibleProperties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Email Meeting Link via Gmail (Optional)
                    </label>
                    <input
                      type="email"
                      value={meetInviteEmail}
                      onChange={(e) => setMeetInviteEmail(e.target.value)}
                      placeholder="owner@example.com or tech@ocrentalpro.com"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction === 'meet_create'}
                    className="w-full py-3 bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'meet_create' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Video className="w-4 h-4" />
                    )}
                    <span>Create Google Meet Space</span>
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-sky-100 shadow-sm space-y-4">
                <h3 className="font-extrabold text-base text-sky-950 font-['Outfit']">
                  Active Google Meet Rooms ({meetSpaces.length})
                </h3>
                {meetSpaces.length === 0 ? (
                  <div className="p-10 text-center rounded-2xl bg-sky-50/50 border border-sky-100 text-xs text-slate-500">
                    No Google Meet rooms generated yet. Create a room on the left to start an owner consultation or property walkthrough.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {meetSpaces.map((m) => (
                      <div
                        key={m.name}
                        className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-xs text-sky-950">{m.topic}</p>
                          <p className="text-[11px] text-slate-500">
                            {m.unitName ? `${m.unitName} • ` : ''}Code: <span className="font-mono font-bold text-sky-800">{m.meetingCode}</span> • {m.createdAt}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2 shrink-0">
                          <button
                            onClick={() => copyToClipboard(m.meetingUri)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-sky-900 font-bold text-xs flex items-center space-x-1 cursor-pointer"
                          >
                            {copiedUri === m.meetingUri ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedUri === m.meetingUri ? 'Copied' : 'Copy Link'}</span>
                          </button>
                          <a
                            href={m.meetingUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-1.5 rounded-xl bg-[#cf7166] hover:bg-[#bd6257] text-white font-bold text-xs inline-flex items-center space-x-1"
                          >
                            <span>Join Meet</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
