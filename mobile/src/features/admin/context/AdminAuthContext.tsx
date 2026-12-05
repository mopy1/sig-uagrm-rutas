import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface AdminAuthContextValue {
  /** PIN verificado por `/api/campo`, o `null` si no hay sesión admin. */
  pin: string | null;
  isAuthenticated: boolean;
  authenticate: (pin: string) => void;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

/**
 * Mantiene en memoria el PIN administrativo verificado. No se persiste en
 * disco: al reiniciar la app la sesión de administrador se pierde.
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [pin, setPin] = useState<string | null>(null);

  const authenticate = useCallback((nextPin: string) => {
    setPin(nextPin.trim() || null);
  }, []);

  const logout = useCallback(() => setPin(null), []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      pin,
      isAuthenticated: pin !== null,
      authenticate,
      logout,
    }),
    [pin, authenticate, logout],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth debe usarse dentro de <AdminAuthProvider>");
  }
  return context;
}
