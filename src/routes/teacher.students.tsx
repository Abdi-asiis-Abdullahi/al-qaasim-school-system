import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/teacher/students")({
  component: () => <RoleGuard allow={["teacher", "admin"]}><Page /></RoleGuard>,
});

function Page() {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => {
    supabase.from("students").select("*, classes(name, section)").order("full_name").then(({ data }) => setList(data ?? []));
  }, []);
  return (
    <DashboardShell title="Students">
      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">All Students</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Class</TableHead><TableHead>Parent</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.map(s => (
                <TableRow key={s.id}>
                  <TableCell><Badge variant="secondary">{s.student_code}</Badge></TableCell>
                  <TableCell className="font-medium">{s.full_name}</TableCell>
                  <TableCell>{s.classes ? `${s.classes.name}-${s.classes.section}` : "—"}</TableCell>
                  <TableCell>{s.parent_name ?? "—"}</TableCell>
                </TableRow>
              ))}
              {list.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">No students.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
