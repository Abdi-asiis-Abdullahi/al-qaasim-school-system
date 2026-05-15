import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { WelcomeBanner } from "@/components/WelcomeBanner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GraduationCap, ClipboardCheck, BookMarked, CalendarClock, ArrowRight } from "lucide-react";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/teacher/dashboard")({
  component: () => <RoleGuard allow={["teacher"]}><Page /></RoleGuard>,
});

function Page() {
  const [counts, setCounts] = useState({ students: 0, classes: 0, upcomingExams: 0, marks: 0 });
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [recentMarks, setRecentMarks] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [s, c, e, m, exNext, mkRecent] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }),
        supabase.from("classes").select("id", { count: "exact", head: true }),
        supabase.from("exams").select("id", { count: "exact", head: true }).gte("exam_date", today),
        supabase.from("marks").select("id", { count: "exact", head: true }),
        supabase.from("exams").select("*, classes(name, section)").gte("exam_date", today).order("exam_date", { ascending: true }).limit(5),
        supabase.from("marks").select("*, students(full_name)").order("created_at", { ascending: false }).limit(5),
      ]);
      setCounts({
        students: s.count ?? 0,
        classes: c.count ?? 0,
        upcomingExams: e.count ?? 0,
        marks: m.count ?? 0,
      });
      setUpcoming(exNext.data ?? []);
      setRecentMarks(mkRecent.data ?? []);
    })();
  }, []);

  return (
    <DashboardShell title="Teacher Dashboard">
      <WelcomeBanner />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Students" value={counts.students} icon={GraduationCap} gradient="primary" />
        <StatCard label="Classes" value={counts.classes} icon={ClipboardCheck} gradient="cyan" />
        <StatCard label="Upcoming Exams" value={counts.upcomingExams} icon={CalendarClock} gradient="warning" />
        <StatCard label="Marks Recorded" value={counts.marks} icon={BookMarked} gradient="success" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Upcoming Exams</CardTitle>
            <Button asChild size="sm" variant="ghost"><Link to="/teacher/exams">View all <ArrowRight className="ml-1 h-3 w-3" /></Link></Button>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No upcoming exams.</p>}
            <div className="space-y-3">
              {upcoming.map((e) => (
                <div key={e.id} className="rounded-lg border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{e.title}</p>
                      <p className="text-xs text-muted-foreground">{e.subject}{e.classes ? ` · ${e.classes.name}-${e.classes.section}` : ""}</p>
                    </div>
                    <Badge variant="secondary">{e.exam_type}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><CalendarClock className="h-3 w-3" />{format(parseISO(e.exam_date), "PP")}{e.start_time ? ` · ${e.start_time.slice(0, 5)}` : ""}{e.duration_minutes ? ` · ${e.duration_minutes}m` : ""}</span>
                    {e.room && <span>Room {e.room}</span>}
                  </div>
                  {e.instructions && <p className="mt-2 text-xs text-muted-foreground">{e.instructions}</p>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Recent Marks</CardTitle>
            <Button asChild size="sm" variant="ghost"><Link to="/teacher/marks">Manage <ArrowRight className="ml-1 h-3 w-3" /></Link></Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Subject</TableHead><TableHead>Score</TableHead></TableRow></TableHeader>
              <TableBody>
                {recentMarks.length === 0 && <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">No marks entered yet.</TableCell></TableRow>}
                {recentMarks.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.students?.full_name}</TableCell>
                    <TableCell>{m.subject} <Badge variant="secondary" className="ml-1">{m.exam_type}</Badge></TableCell>
                    <TableCell>{m.score}/{m.max_score}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
