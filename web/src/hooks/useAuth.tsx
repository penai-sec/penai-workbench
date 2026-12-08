import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import api from "../api/client";
import { apiErrorMessage } from "../api/errors";
import type { User } from "../api/types";
import { toast } from "../ui/toaster";

export type WorkbenchAuthMode = "multi_user" | "single_token";

export interface WorkbenchTokenInfo {
  id: number;
  name: string;
  token_prefix: string;
  expires_at: string | null;
  scopes: string[] | null;
  allowed_project_ids: number[] | null;
}

interface IntrospectResponse {
  protocol_version: string;
  auth_method: string;
  audience: string;
  user: User;
  token: WorkbenchTokenInfo | null;
  capabilities: string[];
}

interface GatewayStatusResponse {
  auth_mode: WorkbenchAuthMode;
  connected: boolean;
  upstream_configured: boolean;
}

interface AuthCtx {
  user: User | null;
  authMode: WorkbenchAuthMode;
  tokenInfo: WorkbenchTokenInfo | null;
  loading: boolean;
  authError?: string | null;
  retryAuth?: () => Promise<void>;
  connectWithToken: (token: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const Ctx = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<WorkbenchAuthMode>("multi_user");
  const [tokenInfo, setTokenInfo] = useState<WorkbenchTokenInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const probeSession = useCallback(async (isMounted: () => boolean) => {
    setLoading(true);
    setAuthError(null);
    try {
      const { data: status } = await api.get<GatewayStatusResponse>("/wb-auth/status");
      if (!isMounted()) return;
      setAuthMode(status.auth_mode);
      if (!status.connected) {
        setUser(null);
        setTokenInfo(null);
        return;
      }
      const { data } = await api.get<IntrospectResponse>("/api/workbench/v1/auth/introspect");
      if (!isMounted()) return;
      window.dispatchEvent(new Event("workbench:authenticated"));
      setUser(data.user);
      setTokenInfo(data.token);
    } catch (error) {
      if (!isMounted()) return;
      const status = (error as { response?: { status?: number } })?.response?.status;
      setUser(null);
      setTokenInfo(null);
      if (status !== 401 && status !== 403) {
        setAuthError(apiErrorMessage(error, "无法验证工作台连接状态，请检查网关或上游服务是否可用"));
      }
    } finally {
      if (isMounted()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    localStorage.removeItem("penai_token");
    localStorage.removeItem("penai_user");
    const expired = () => {
      setUser((prev) => {
        if (prev) toast.warning("工作台令牌已失效或过期，请重新连接");
        return null;
      });
      setTokenInfo(null);
      window.dispatchEvent(new Event("workbench:reset"));
    };
    window.addEventListener("auth:expired", expired);
    void probeSession(() => mounted);
    return () => {
      mounted = false;
      window.removeEventListener("auth:expired", expired);
    };
  }, [probeSession]);

  const retryAuth = useCallback(async () => {
    await probeSession(() => true);
  }, [probeSession]);

  const connectWithToken = async (token: string) => {
    const { data } = await api.post<IntrospectResponse>("/wb-auth/connect", {
      token: token.trim(),
    });
    setAuthError(null);
    window.dispatchEvent(new Event("workbench:authenticated"));
    setUser(data.user);
    setTokenInfo(data.token);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post("/wb-auth/disconnect");
    } finally {
      setUser(null);
      setTokenInfo(null);
      setAuthError(null);
      window.dispatchEvent(new Event("workbench:reset"));
    }
  };

  return (
    <Ctx.Provider
      value={{
        user,
        authMode,
        tokenInfo,
        loading,
        authError,
        retryAuth,
        connectWithToken,
        logout,
        setUser,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
