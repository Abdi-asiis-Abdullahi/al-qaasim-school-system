import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Check, X, Clock } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/teacher/attendance")({
  component: () => <RoleGuard allow={["teacher", "admin"]}><Page /></RoleGuard>,
});

interface Student { id: string; full_name: string; student_code: string; class_id: string | null }

function Page() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<{ id: string; name: string; section: string }[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState<string>("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, "present" | "absent" | "late">>({});

  useEffect(() => {
    supabase.from("classes").select("*").order("name").then(({ data }) => setClasses(data ?? []));
  }, []);

  useEffect(() => {
    if (!classId) return setStudents([]);
    supabase.from("students").select("id, full_name, student_code, class_id").eq("class_id", classId).order("full_name")
      .then(({ data }) => {
        setStudents(data ?? []);
        const initial: Record<string, "present" | "absent" | "late"> = {};
        data?.forEach(s => initial[s.id] = "present");
        setMarks(initial);
      });
  }, [classId]);

  const save = async () => {
    if (!classId) return toast.error("Select a class");
    if (students.length === 0) return toast.error("No students in class");
    const rows = students.map(s => ({
      student_id: s.id, class_id: classId, date, status: marks[s.id] ?? "present", marked_by: user?.id ?? null,
    }));
    const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "student_id,date" });
    if (error) toast.error(error.message); else toast.success("Attendance saved");
  };

  return (
    <DashboardShell title="Mark Attendance">
      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">Select Class & Date</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-3">
            <div><Label>Class</Label>
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger><SelectValue placeholder="Choose class" /></SelectTrigger>
                <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name} - {c.section}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Date</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
            <div className="flex items-end"><Button className="bg-gradient-primary w-full" onClick={save}>Save Attendance</Button></div>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader><CardTitle className="text-base">Students</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {students.map(s => {
                const status = marks[s.id] ?? "present";
                return (
                  <TableRow key={s.id}>
                    <TableCell><Badge variant="secondary">{s.student_code}</Badge></TableCell>
                    <TableCell className="font-medium">{s.full_name}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" variant={status === "present" ? "default" : "outline"} onClick={() => setMarks({ ...marks, [s.id]: "present" })} className={status === "present" ? "bg-success text-success-foreground hover:bg-success/90" : ""}><Check className="h-4 w-4 mr-1" />Present</Button>
                        <Button size="sm" variant={status === "absent" ? "default" : "outline"} onClick={() => setMarks({ ...marks, [s.id]: "absent" })} className={status === "absent" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}><X className="h-4 w-4 mr-1" />Absent</Button>
                        <Button size="sm" variant={status === "late" ? "default" : "outline"} onClick={() => setMarks({ ...marks, [s.id]: "late" })} className={status === "late" ? "bg-warning text-warning-foreground hover:bg-warning/90" : ""}><Clock className="h-4 w-4 mr-1" />Late</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {students.length === 0 && <TableRow><TableCell colSpan={3} className="py-10 text-center text-muted-foreground">{classId ? "No students in this class." : "Select a class to begin."}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
