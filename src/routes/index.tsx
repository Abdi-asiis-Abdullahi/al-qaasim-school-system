import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth, dashboardPathFor } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/")({ component: Index });

function Index() {
  const { user, role, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-hero">
        <Loader2 className="h-10 w-10 animate-spin text-primary-foreground" />
      </div>
    );
  }
  if (!user || !role) return <Navigate to="/login" />;
  return <Navigate to={dashboardPathFor(role)} />;
}
