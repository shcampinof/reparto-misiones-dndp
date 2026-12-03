import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiDemoLogin, apiMe } from "../api";
import { selectInstitutionalAccount } from "../auth/session";

const AuthContext = createContext(null);
const TOKEN_KEY = "sigip-demo-token";

export function AuthProvider({ children, entra = null }) {
  const [token, setToken] = useState(() =>
    entra
      ? entra.instance.getActiveAccount()
        ? "entra-session"
        : ""
      : sessionStorage.getItem(TOKEN_KEY) || "",
  );
  const [profile, setProfile] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [authError, setAuthError] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(Boolean(token));

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    selectInstitutionalAccount("");
    setToken("");
    setProfile(null);
    setAccounts([]);
    setLoadingProfile(false);
  }, []);

  const logout = useCallback(async () => {
    clearSession();
    if (entra) {
      try {
        await entra.logout();
      } catch {
        setAuthError(
          "No fue posible cerrar la sesión de Microsoft. Vuelva a intentarlo.",
        );
      }
    }
  }, [clearSession, entra]);

  useEffect(() => {
    const denied = (event) => {
      clearSession();
      setAuthError(event.detail);
    };
    window.addEventListener("sigip:unauthorized", denied);
    if (entra) sessionStorage.removeItem(TOKEN_KEY);
    return () => window.removeEventListener("sigip:unauthorized", denied);
  }, [clearSession, entra]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiMe(token)
      .then((data) => {
        if (!cancelled) {
          setProfile(data.profile);
          setAccounts(data.accounts || []);
          if (entra) selectInstitutionalAccount(data.profile.accountId);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          clearSession();
          setAuthError(error.message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, clearSession, entra]);

  const loginInstitutional = useCallback(async () => {
    setAuthError("");
    if (!entra) return;
    selectInstitutionalAccount("");
    await entra.login();
  }, [entra]);

  const selectAccount = useCallback(
    async (id) => {
      if (!accounts.some((account) => account.id === id)) return;
      setLoadingProfile(true);
      selectInstitutionalAccount(id);
      try {
        const data = await apiMe(token);
        setProfile(data.profile);
        setAccounts(data.accounts || []);
      } catch (error) {
        clearSession();
        setAuthError(error.message);
      } finally {
        setLoadingProfile(false);
      }
    },
    [accounts, token, clearSession],
  );

  const loginDemo = useCallback(async (userId) => {
    const data = await apiDemoLogin(userId);
    sessionStorage.setItem(TOKEN_KEY, data.accessToken);
    setToken(data.accessToken);
    setProfile(data.profile);
    setLoadingProfile(false);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      token,
      profile,
      accounts,
      authError,
      institutional: Boolean(entra),
      loadingProfile,
      loginDemo,
      loginInstitutional,
      selectAccount,
      logout,
    }),
    [
      token,
      profile,
      accounts,
      authError,
      entra,
      loadingProfile,
      loginDemo,
      loginInstitutional,
      selectAccount,
      logout,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return value;
}
