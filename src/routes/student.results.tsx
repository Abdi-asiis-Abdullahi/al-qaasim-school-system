import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/student/results")({
  component: () => <RoleGuard allow={["student"]}><Page /></RoleGuard>,
});

function examLabel(t: string) {
  if (t === "monthly") return "Monthly Exam";
  if (t === "midterm") return "Midterm Exam";
  if (t === "final") return "Final Exam";
  if (t === "re_exam") return "Re-Exam";
  return t;
}

function gradeFor(pct: number) {
  if (pct >= 90) return { grade: "A+", color: "bg-success text-success-foreground" };
  if (pct >= 80) return { grade: "A", color: "bg-success text-success-foreground" };
  if (pct >= 70) return { grade: "B", color: "bg-primary text-primary-foreground" };
  if (pct >= 60) return { grade: "C", color: "bg-accent text-accent-foreground" };
  if (pct >= 50) return { grade: "D", color: "bg-warning text-warning-foreground" };
  return { grade: "F", color: "bg-destructive text-destructive-foreground" };
}

function Page() {
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [type, setType] = useState<string>("all");
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: stu } = await supabase.from("students").select("id").eq("user_id", user.id).maybeSingle();
      if (!stu) return;
      const { data } = await supabase.from("marks").select("*").eq("student_id", stu.id).order("exam_date", { ascending: false });
      setList(data ?? []);
    })();
  }, [user]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return list.filter(m => {
      if (type !== "all" && m.exam_type !== type) return false;
      if (term && !m.subject?.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [list, type, q]);

  return (
    <DashboardShell title="My Results">
      <Card className="shadow-card">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <CardTitle className="text-base">Exam Results</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search subject…" className="w-48" />
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All exam types</SelectItem>
                <SelectItem value="monthly">Monthly Exam</SelectItem>
                <SelectItem value="midterm">Midterm Exam</SelectItem>
                <SelectItem value="final">Final Exam</SelectItem>
                <SelectItem value="re_exam">Re-Exam</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Score</TableHead><TableHead>%</TableHead><TableHead>Grade</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
            <TableBody>
              {filtered.map(m => {
                const pct = (Number(m.score) / Number(m.max_score)) * 100;
                const g = gradeFor(pct);
                return (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.subject}</TableCell>
                    <TableCell><Badge variant="secondary">{examLabel(m.exam_type)}</Badge></TableCell>
                    <TableCell>{m.score}/{m.max_score}</TableCell>
                    <TableCell>{Math.round(pct)}%</TableCell>
                    <TableCell><Badge className={g.color}>{g.grade}</Badge></TableCell>
                    <TableCell>{m.exam_date}</TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No results match.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
