import { useAuth } from "../contexts/AuthContext.jsx";

export function usePermission() {
  const { can, canAccess, canField, isMainAdmin, role } = useAuth();
  return { can, canAccess, canField, isMainAdmin, role };
}