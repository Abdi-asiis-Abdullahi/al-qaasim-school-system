import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/student/attendance")({
  component: () => <RoleGuard allow={["student"]}><Page /></RoleGuard>,
});

function Page() {
  const { user } = useAuth();
  const [list, setList] = useState<{ date: string; status: string }[]>([]);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: stu } = await supabase.from("students").select("id").eq("user_id", user.id).maybeSingle();
      if (!stu) return;
      const { data } = await supabase.from("attendance").select("date, status").eq("student_id", stu.id).order("date", { ascending: false });
      setList(data ?? []);
    })();
  }, [user]);

  return (
    <DashboardShell title="My Attendance">
      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">History</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.map((r, i) => (
                <TableRow key={i}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>
                    <Badge className={r.status === "present" ? "bg-success text-success-foreground" : r.status === "absent" ? "bg-destructive text-destructive-foreground" : "bg-warning text-warning-foreground"}>
                      {r.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {list.length === 0 && <TableRow><TableCell colSpan={2} className="py-10 text-center text-muted-foreground">No attendance records yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
