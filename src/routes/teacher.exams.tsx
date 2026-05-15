import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarClock, MapPin, BookOpen, Search, History } from "lucide-react";
import { format, parseISO, isBefore, startOfDay } from "date-fns";

export const Route = createFileRoute("/teacher/exams")({
  component: () => <RoleGuard allow={["teacher", "admin"]}><Page /></RoleGuard>,
});

interface ExamRow {
  id: string;
  title: string;
  subject: string;
  exam_type: string;
  exam_date: string;
  start_time: string | null;
  duration_minutes: number | null;
  room: string | null;
  instructions: string | null;
  class_id: string | null;
  classes?: { name: string; section: string } | null;
}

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
  if (t === "re_exam") return "Re-Exam";
  return t;
}

function Page() {
  const { user } = useAuth();
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string; section: string }[]>([]);
  const [q, setQ] = useState("");
  const [pastClass, setPastClass] = useState<string>("all");
  const [pastType, setPastType] = useState<string>("all");

  const load = async () => {
    const [exRes, mkRes, clRes] = await Promise.all([
      supabase.from("exams").select("*, classes(name, section)").order("exam_date", { ascending: true }),
      supabase.from("marks").select("*, students(full_name, class_id)").order("exam_date", { ascending: false }),
      supabase.from("classes").select("*").order("name"),
    ]);
    setExams((exRes.data ?? []) as ExamRow[]);
    setClasses(clRes.data ?? []);
    let myMarks = mkRes.data ?? [];
    if (user) {
      myMarks = myMarks.filter((m: any) => m.entered_by === user.id || m.last_edited_by === user.id);
    }
    setMarks(myMarks);
  };
  useEffect(() => { load(); }, [user]);

  const filteredPastMarks = useMemo(() => marks.filter((m: any) => {
    if (pastClass !== "all" && m.students?.class_id !== pastClass) return false;
    if (pastType !== "all" && m.exam_type !== pastType) return false;
    return true;
  }), [marks, pastClass, pastType]);


  const today = startOfDay(new Date());
  const upcoming = useMemo(() => exams.filter((e) => !isBefore(parseISO(e.exam_date), today)), [exams]);

  const filterExams = (rows: ExamRow[]) => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((e) => [e.title, e.subject, e.classes ? `${e.classes.name}-${e.classes.section}` : ""].join(" ").toLowerCase().includes(term));
  };

  const next = upcoming[0];

  return (
    <DashboardShell title="Exams Management">
      {next && (
        <Card className="mb-6 overflow-hidden border-0 bg-gradient-hero text-primary-foreground shadow-elegant">
          <CardContent className="grid gap-4 p-6 md:grid-cols-4">
            <div className="md:col-span-2">
              <p className="text-xs uppercase tracking-wider text-primary-foreground/70">Next Exam</p>
              <h3 className="mt-1 text-xl font-semibold">{next.title}</h3>
              <p className="mt-1 text-sm text-primary-foreground/80">{next.subject}{next.classes ? ` · ${next.classes.name}-${next.classes.section}` : ""} · {examLabel(next.exam_type)}</p>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <CalendarClock className="h-4 w-4 text-accent" />
              <div>
                <p className="font-medium">{format(parseISO(next.exam_date), "PPP")}</p>
                {next.start_time && <p className="text-xs opacity-80">{next.start_time.slice(0, 5)}{next.duration_minutes ? ` · ${next.duration_minutes} min` : ""}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-accent" />{next.room ?? "Room TBD"}</div>
            {next.instructions && <p className="md:col-span-4 rounded-lg bg-white/10 p-3 text-xs backdrop-blur">{next.instructions}</p>}
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming"><BookOpen className="mr-2 h-4 w-4" />Upcoming Exams</TabsTrigger>
          <TabsTrigger value="past"><History className="mr-2 h-4 w-4" />Past Exams</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="mt-4">
          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
              <CardTitle className="text-base">Scheduled exams</CardTitle>
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-7" />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Exam</TableHead><TableHead>Subject</TableHead><TableHead>Class</TableHead><TableHead>Type</TableHead><TableHead>Date & Time</TableHead><TableHead>Room</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filterExams(upcoming).length === 0 && <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No upcoming exams.</TableCell></TableRow>}
                  {filterExams(upcoming).map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell>{e.subject}</TableCell>
                      <TableCell>{e.classes ? `${e.classes.name}-${e.classes.section}` : "—"}</TableCell>
                      <TableCell><Badge variant="secondary">{examLabel(e.exam_type)}</Badge></TableCell>
                      <TableCell>
                        <div className="text-sm">{format(parseISO(e.exam_date), "PP")}</div>
                        {e.start_time && <div className="text-xs text-muted-foreground">{e.start_time.slice(0, 5)}{e.duration_minutes ? ` · ${e.duration_minutes}m` : ""}</div>}
                      </TableCell>
                      <TableCell>{e.room ?? "—"}</TableCell>
                      <TableCell className="text-right"><Button asChild size="sm" variant="outline"><Link to="/teacher/marks">Enter Marks</Link></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="past" className="mt-4">
          <Card className="shadow-card">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base">My exam results</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select className="h-9 rounded-md border bg-background px-2 text-sm" value={pastClass} onChange={e => setPastClass(e.target.value)}>
                  <option value="all">All classes</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
                </select>
                <select className="h-9 rounded-md border bg-background px-2 text-sm" value={pastType} onChange={e => setPastType(e.target.value)}>
                  <option value="all">All types</option>
                  <option value="monthly">Monthly Exam</option>
                  <option value="midterm">Midterm Exam</option>
                  <option value="final">Final Exam</option>
                  <option value="re_exam">Re-Exam</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Score</TableHead><TableHead>%</TableHead><TableHead>Grade</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filteredPastMarks.length === 0 && <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">No exam results match the filters.</TableCell></TableRow>}
                  {filteredPastMarks.map((m) => {
                    const pct = (Number(m.score) / Number(m.max_score || 1)) * 100;
                    const g = gradeFor(pct);
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{m.students?.full_name ?? "—"}</TableCell>
                        <TableCell>{m.subject}</TableCell>
                        <TableCell><Badge variant="secondary">{examLabel(m.exam_type)}</Badge></TableCell>
                        <TableCell>{m.score}/{m.max_score}</TableCell>
                        <TableCell>{Math.round(pct)}%</TableCell>
                        <TableCell><Badge className={g.color}>{g.grade}</Badge></TableCell>
                        <TableCell>{g.pass ? <Badge className="bg-success text-success-foreground">Pass</Badge> : <Badge className="bg-destructive text-destructive-foreground">Fail</Badge>}</TableCell>
                        <TableCell>{m.exam_date}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <p className="mt-3 text-xs text-muted-foreground">Edit any record from the <Link to="/teacher/marks" className="text-primary hover:underline">Marks</Link> page.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </DashboardShell>
  );
}
