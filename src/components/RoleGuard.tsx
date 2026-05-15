import { ReactNode } from "react";
import { Navigate } from "@tanstack/react-router";
import { useAuth, AppRole, dashboardPathFor } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

export function RoleGuard({ allow, children }: { allow: AppRole[]; children: ReactNode }) {
  const { user, role, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (!role) return <Navigate to="/login" />;
  if (!allow.includes(role)) return <Navigate to={dashboardPathFor(role)} />;
  return <>{children}</>;
}
