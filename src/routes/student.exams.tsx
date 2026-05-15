import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, MapPin, BookMarked } from "lucide-react";
import { format, parseISO, isBefore, startOfDay } from "date-fns";

export const Route = createFileRoute("/student/exams")({
  component: () => <RoleGuard allow={["student"]}><Page /></RoleGuard>,
});

function gradeFor(pct: number) {
  if (pct >= 90) return { grade: "A+", color: "bg-success text-success-foreground", pass: true };
  if (pct >= 80) return { grade: "A", color: "bg-success text-success-foreground", pass: true };
  if (pct >= 70) return { grade: "B", color: "bg-primary text-primary-foreground", pass: true };
  if (pct >= 60) return { grade: "C", color: "bg-accent text-accent-foreground", pass: true };
  if (pct >= 50) return { grade: "D", color: "bg-warning text-warning-foreground", pass: true };
  return { grade: "F", color: "bg-destructive text-destructive-foreground", pass: false };
}

function examLabel(t: string) {
  if (t === "monthly") return "Monthly Exam";
  if (t === "midterm") return "Midterm Exam";
  if (t === "final") return "Final Exam";
  return t;
}

function Page() {
  const { user } = useAuth();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: stu } = await supabase.from("students").select("id, class_id").eq("user_id", user.id).maybeSingle();
      if (!stu) return;
      setStudentId(stu.id); setClassId(stu.class_id);
      const [exRes, mkRes, tRes] = await Promise.all([
        supabase.from("exams").select("*, classes(name, section)").order("exam_date", { ascending: true }),
        supabase.from("marks").select("*").eq("student_id", stu.id).order("exam_date", { ascending: false }),
        supabase.from("teachers").select("id, full_name, subject"),
      ]);
      setExams((exRes.data ?? []).filter((e: any) => !e.class_id || e.class_id === stu.class_id));
      setMarks(mkRes.data ?? []);
      const tmap: Record<string, string> = {};
      (tRes.data ?? []).forEach((t: any) => { tmap[t.id] = t.full_name; });
      setTeachers(tmap);
    })();
  }, [user]);

  const today = startOfDay(new Date());
  const upcoming = useMemo(() => exams.filter((e) => !isBefore(parseISO(e.exam_date), today)), [exams]);
  const next = upcoming[0];

  return (
    <DashboardShell title="My Exams">
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming Exams</TabsTrigger>
          <TabsTrigger value="past">Past Results</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="mt-4 space-y-4">
          {next && (
            <Card className="overflow-hidden border-0 bg-gradient-hero text-primary-foreground shadow-elegant">
              <CardContent className="grid gap-4 p-6 md:grid-cols-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-primary-foreground/70">Next Exam</p>
                  <h3 className="mt-1 text-xl font-semibold">{next.title}</h3>
                  <p className="text-sm text-primary-foreground/80">{next.subject} · {examLabel(next.exam_type)}</p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <CalendarClock className="h-4 w-4 text-accent" />
                  <div>
                    <p className="font-medium">{format(parseISO(next.exam_date), "PPP")}</p>
                    {next.start_time && <p className="text-xs opacity-80">{next.start_time.slice(0, 5)}{next.duration_minutes ? ` · ${next.duration_minutes} min` : ""}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-accent" />{next.room ?? "Room TBD"}</div>
                {next.instructions && <p className="md:col-span-3 rounded-lg bg-white/10 p-3 text-xs backdrop-blur">{next.instructions}</p>}
              </CardContent>
            </Card>
          )}
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">All upcoming exams</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Date & Time</TableHead><TableHead>Room</TableHead><TableHead>Instructions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {upcoming.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No upcoming exams.</TableCell></TableRow>}
                  {upcoming.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell>{e.subject}</TableCell>
                      <TableCell><Badge variant="secondary">{examLabel(e.exam_type)}</Badge></TableCell>
                      <TableCell>
                        <div className="text-sm">{format(parseISO(e.exam_date), "PP")}</div>
                        {e.start_time && <div className="text-xs text-muted-foreground">{e.start_time.slice(0, 5)}{e.duration_minutes ? ` · ${e.duration_minutes}m` : ""}</div>}
                      </TableCell>
                      <TableCell>{e.room ?? "—"}</TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-muted-foreground">{e.instructions ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="past" className="mt-4">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookMarked className="h-4 w-4" /> My Published Results</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Score</TableHead><TableHead>%</TableHead><TableHead>Grade</TableHead><TableHead>Status</TableHead><TableHead>Teacher</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                <TableBody>
                  {marks.length === 0 && <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">No results yet.</TableCell></TableRow>}
                  {marks.map((m) => {
                    const pct = (Number(m.score) / Number(m.max_score || 1)) * 100;
                    const g = gradeFor(pct);
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.subject}</TableCell>
                        <TableCell><Badge variant="secondary">{examLabel(m.exam_type)}</Badge></TableCell>
                        <TableCell>{m.score}/{m.max_score}</TableCell>
                        <TableCell>{Math.round(pct)}%</TableCell>
                        <TableCell><Badge className={g.color}>{g.grade}</Badge></TableCell>
                        <TableCell>{g.pass ? <Badge className="bg-success text-success-foreground">Pass</Badge> : <Badge className="bg-destructive text-destructive-foreground">Fail</Badge>}</TableCell>
                        <TableCell className="text-muted-foreground">{teachers[m.entered_by ?? ""] ?? "—"}</TableCell>
                        <TableCell>{m.exam_date}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </DashboardShell>
  );
}
