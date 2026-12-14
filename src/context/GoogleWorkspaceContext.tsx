import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  initAuth,
  googleSignIn,
  logoutGoogle,
  clearAccessToken,
  getAccessToken,
} from '../services/googleAuth';
import {
  DriveFolderInfo,
  UnitCalendarInfo,
  ManagementContractDoc,
  SheetExportResult,
  MeetSpaceInfo,
  GoogleTaskItem,
  WorkspaceAuthError,
} from '../services/googleWorkspaceService';
import {
  WorkspaceConfirmModal,
  WorkspaceConfirmRequest,
} from '../components/Workspace/WorkspaceConfirmModal';

interface GoogleWorkspaceContextValue {
  googleUser: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  authError: string | null;
  signIn: () => Promise<string | null>;
  signOut: () => Promise<void>;
  handleApiError: (err: unknown) => string;
  requestConfirmation: (req: WorkspaceConfirmRequest) => Promise<boolean>;

  // Shared live Workspace mappings across tabs
  rootDriveFolder: DriveFolderInfo | null;
  setRootDriveFolder: (folder: DriveFolderInfo | null) => void;
  unitFolders: Record<string, DriveFolderInfo>;
  setUnitFolder: (propertyId: string, folder: DriveFolderInfo) => void;

  unitCalendars: Record<string, UnitCalendarInfo>;
  setUnitCalendar: (propertyId: string, calendar: UnitCalendarInfo) => void;

  unitContracts: Record<string, ManagementContractDoc>;
  setUnitContract: (propertyId: string, doc: ManagementContractDoc) => void;

  sheetExports: SheetExportResult[];
  addSheetExport: (exp: SheetExportResult) => void;

  meetSpaces: MeetSpaceInfo[];
  addMeetSpace: (space: MeetSpaceInfo) => void;

  cleaningTaskListId: string | null;
  setCleaningTaskListId: (id: string | null) => void;
  maintenanceTaskListId: string | null;
  setMaintenanceTaskListId: (id: string | null) => void;
  workspaceTasks: GoogleTaskItem[];
  setWorkspaceTasks: React.Dispatch<React.SetStateAction<GoogleTaskItem[]>>;
}

const GoogleWorkspaceContext = createContext<GoogleWorkspaceContextValue | undefined>(undefined);

export const GoogleWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [rootDriveFolder, setRootDriveFolder] = useState<DriveFolderInfo | null>(null);
  const [unitFolders, setUnitFolders] = useState<Record<string, DriveFolderInfo>>({});
  const [unitCalendars, setUnitCalendars] = useState<Record<string, UnitCalendarInfo>>({});
  const [unitContracts, setUnitContracts] = useState<Record<string, ManagementContractDoc>>({});
  const [sheetExports, setSheetExports] = useState<SheetExportResult[]>([]);
  const [meetSpaces, setMeetSpaces] = useState<MeetSpaceInfo[]>([]);
  const [cleaningTaskListId, setCleaningTaskListId] = useState<string | null>(null);
  const [maintenanceTaskListId, setMaintenanceTaskListId] = useState<string | null>(null);
  const [workspaceTasks, setWorkspaceTasks] = useState<GoogleTaskItem[]>([]);

  // Confirmation modal promise queue
  const [confirmRequest, setConfirmRequest] = useState<WorkspaceConfirmRequest | null>(null);
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        setAuthError(null);
      },
      () => {
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const signIn = useCallback(async (): Promise<string | null> => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      return result.accessToken;
    } catch (err: any) {
      const msg =
        err?.code === 'auth/popup-closed-by-user'
          ? 'Sign-in window was closed before completing.'
          : err?.message || 'Unable to connect Google Workspace.';
      setAuthError(msg);
      return null;
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setRootDriveFolder(null);
    setUnitFolders({});
    setUnitCalendars({});
    setUnitContracts({});
    setWorkspaceTasks([]);
    setCleaningTaskListId(null);
    setMaintenanceTaskListId(null);
  }, []);

  const handleApiError = useCallback((err: unknown): string => {
    if (err instanceof WorkspaceAuthError) {
      clearAccessToken();
      setAccessToken(null);
      setNeedsAuth(true);
      setAuthError(err.message);
      return err.message;
    }
    return err instanceof Error ? err.message : 'An unexpected Google Workspace error occurred.';
  }, []);

  const requestConfirmation = useCallback((req: WorkspaceConfirmRequest): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmRequest(req);
    });
  }, []);

  const handleConfirmDecision = (accepted: boolean) => {
    setConfirmRequest(null);
    if (confirmResolverRef.current) {
      confirmResolverRef.current(accepted);
      confirmResolverRef.current = null;
    }
  };

  const setUnitFolder = useCallback((propertyId: string, folder: DriveFolderInfo) => {
    setUnitFolders((prev) => ({ ...prev, [propertyId]: folder }));
  }, []);

  const setUnitCalendar = useCallback((propertyId: string, calendar: UnitCalendarInfo) => {
    setUnitCalendars((prev) => ({ ...prev, [propertyId]: calendar }));
  }, []);

  const setUnitContract = useCallback((propertyId: string, doc: ManagementContractDoc) => {
    setUnitContracts((prev) => ({ ...prev, [propertyId]: doc }));
  }, []);

  const addSheetExport = useCallback((exp: SheetExportResult) => {
    setSheetExports((prev) => [exp, ...prev]);
  }, []);

  const addMeetSpace = useCallback((space: MeetSpaceInfo) => {
    setMeetSpaces((prev) => [space, ...prev]);
  }, []);

  return (
    <GoogleWorkspaceContext.Provider
      value={{
        googleUser,
        accessToken: accessToken || getAccessToken(),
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
      }}
    >
      {children}
      <WorkspaceConfirmModal
        request={confirmRequest}
        onConfirm={() => handleConfirmDecision(true)}
        onCancel={() => handleConfirmDecision(false)}
      />
    </GoogleWorkspaceContext.Provider>
  );
};

export const useGoogleWorkspace = () => {
  const ctx = useContext(GoogleWorkspaceContext);
  if (!ctx) {
    throw new Error('useGoogleWorkspace must be used within a GoogleWorkspaceProvider');
  }
  return ctx;
};
