import { createFileRoute } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/student/profile")({
  component: () => <RoleGuard allow={["student"]}><Page /></RoleGuard>,
});

function Page() {
  const { user, role } = useAuth();
  return (
    <DashboardShell title="Profile">
      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">Account</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div><span className="text-muted-foreground">Email:</span> <span className="font-medium">{user?.email}</span></div>
          <div><span className="text-muted-foreground">Role:</span> <span className="font-medium capitalize">{role}</span></div>
          <div><span className="text-muted-foreground">User ID:</span> <span className="font-mono text-xs">{user?.id}</span></div>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
