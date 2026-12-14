import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  opsApi,
  StaffAccount,
  OpsStateResponse,
} from '../services/opsService';

interface OpsContextValue {
  // Strictly in-memory session token (never persisted to localStorage or sessionStorage)
  opsToken: string | null;
  opsAccount: StaffAccount | null;
  directory: StaffAccount[];
  opsState: OpsStateResponse | null;
  loadingOps: boolean;
  loginStaff: (email: string, password: string, mode?: 'login' | 'setup') => Promise<StaffAccount>;
  logoutStaff: () => void;
  refreshDirectory: () => Promise<void>;
  refreshOpsState: (overrideToken?: string) => Promise<void>;
}

const OpsContext = createContext<OpsContextValue | undefined>(undefined);

export const OpsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [opsToken, setOpsToken] = useState<string | null>(null);
  const [opsAccount, setOpsAccount] = useState<StaffAccount | null>(null);
  const [directory, setDirectory] = useState<StaffAccount[]>([]);
  const [opsState, setOpsState] = useState<OpsStateResponse | null>(null);
  const [loadingOps, setLoadingOps] = useState(false);

  const refreshDirectory = useCallback(async () => {
    try {
      const res = await opsApi.getDirectory();
      setDirectory(res.accounts || []);
    } catch {
      // ignore initial boot race
    }
  }, []);

  useEffect(() => {
    void refreshDirectory();
  }, [refreshDirectory]);

  const refreshOpsState = useCallback(
    async (overrideToken?: string) => {
      const activeToken = overrideToken || opsToken;
      if (!activeToken) return;
      setLoadingOps(true);
      try {
        const state = await opsApi.getState(activeToken);
        setOpsState(state);
      } catch (err: any) {
        if (err?.status === 401) {
          setOpsToken(null);
          setOpsAccount(null);
          setOpsState(null);
        }
      } finally {
        setLoadingOps(false);
      }
    },
    [opsToken]
  );

  const loginStaff = useCallback(
    async (email: string, password: string, mode: 'login' | 'setup' = 'login') => {
      const res = await opsApi.login(email, password, mode);
      setOpsToken(res.token);
      setOpsAccount(res.account);
      await refreshDirectory();
      await refreshOpsState(res.token);
      return res.account;
    },
    [refreshDirectory, refreshOpsState]
  );

  const logoutStaff = useCallback(() => {
    setOpsToken(null);
    setOpsAccount(null);
    setOpsState(null);
  }, []);

  return (
    <OpsContext.Provider
      value={{
        opsToken,
        opsAccount,
        directory,
        opsState,
        loadingOps,
        loginStaff,
        logoutStaff,
        refreshDirectory,
        refreshOpsState,
      }}
    >
      {children}
    </OpsContext.Provider>
  );
};

export const useOps = () => {
  const ctx = useContext(OpsContext);
  if (!ctx) {
    throw new Error('useOps must be used inside OpsProvider');
  }
  return ctx;
};
