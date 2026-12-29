import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from "react";
import { AppState, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import * as SecureStore from "expo-secure-store";
import { useSQLiteContext } from "expo-sqlite";
import { syncWarehouseWithGoogle } from "./googleSync";

const TOKEN_KEY = "flashlight_google_id_token";

// SecureStore is native-only. Web uses localStorage for local development.
async function readStoredToken() {
  if (Platform.OS === "web") {
    return typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_KEY) : null;
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

async function writeStoredToken(token: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function removeStoredToken() {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

type SyncResult = {
  uploaded: number;
  downloaded: number;
  spreadsheetUrl: string;
  sessionToken: string;
};

type GoogleSyncContextValue = {
  idToken: string;
  setIdToken: (token: string) => Promise<void>;
  clearIdToken: () => Promise<void>;
  syncNow: () => Promise<SyncResult | null>;
  syncing: boolean;
  online: boolean;
  lastResult: SyncResult | null;
  error: string;
  syncMode: "manual" | "auto";
  setSyncMode: (mode: "manual" | "auto") => Promise<void>;
};

const GoogleSyncContext = createContext<GoogleSyncContextValue | null>(null);

export function GoogleSyncProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [idToken, setTokenState] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(false);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState("");
  const [syncMode, setSyncModeState] = useState<"manual" | "auto">("manual");
  const running = useRef(false);

  useEffect(() => {
    db.getFirstAsync<{ value: string }>("SELECT value FROM app_settings WHERE key = ?", "google_sync_mode").then((row) => {
      if (row?.value === "auto" || row?.value === "manual") setSyncModeState(row.value);
    }).catch(() => undefined);
    readStoredToken().then((token) => {
      if (token) setTokenState(token);
    }).catch(() => undefined);

    NetInfo.fetch().then((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });

    const unsubscribe = NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return unsubscribe;
  }, []);

  const setIdToken = useCallback(async (token: string) => {
    await writeStoredToken(token);
    setTokenState(token);
    setError("");
  }, []);

  const clearIdToken = useCallback(async () => {
    await removeStoredToken();
    setTokenState("");
  }, []);

  const setSyncMode = useCallback(async (mode: "manual" | "auto") => {
    await db.runAsync("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", "google_sync_mode", mode);
    setSyncModeState(mode);
  }, [db]);

  const syncNow = useCallback(async () => {
    if (!idToken || running.current) return null;
    running.current = true;
    setSyncing(true);
    setError("");
    try {
      const result = await syncWarehouseWithGoogle(db, idToken);
      if (result.sessionToken && result.sessionToken !== idToken) {
        await writeStoredToken(result.sessionToken);
        setTokenState(result.sessionToken);
      }
      setLastResult(result);
      return result;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "حدث خطأ أثناء المزامنة.";
      setError(message);
      if (/expired|invalid|sign-in|token/i.test(message)) {
        const storedToken = await readStoredToken();
        if (storedToken && storedToken !== idToken && storedToken.startsWith("fls.")) {
          setTokenState(storedToken);
        } else {
          await clearIdToken();
        }
      }
      return null;
    } finally {
      running.current = false;
      setSyncing(false);
    }
  }, [db, idToken, clearIdToken]);



  useEffect(() => {
    if (syncMode !== "auto" || !idToken || !online) return;
    void syncNow();
    const timer = setInterval(() => void syncNow(), 20000);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncNow();
    });
    return () => { clearInterval(timer); appState.remove(); };
  }, [syncMode, idToken, online, syncNow]);

  return (
    <GoogleSyncContext.Provider
      value={{ idToken, setIdToken, clearIdToken, syncNow, syncing, online, lastResult, error, syncMode, setSyncMode }}
    >
      {children}
    </GoogleSyncContext.Provider>
  );
}

export function useGoogleSync() {
  const value = useContext(GoogleSyncContext);
  if (!value) throw new Error("useGoogleSync must be used inside GoogleSyncProvider.");
  return value;
}
