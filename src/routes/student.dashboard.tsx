import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { WelcomeBanner } from "@/components/WelcomeBanner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { CalendarCheck, TrendingUp, Award, CalendarClock, ArrowRight, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ResponsiveContainer, RadialBarChart, RadialBar, PolarAngleAxis } from "recharts";
import { format, parseISO, isBefore, startOfDay } from "date-fns";

export const Route = createFileRoute("/student/dashboard")({
  component: () => <RoleGuard allow={["student"]}><Page /></RoleGuard>,
});

function examLabel(t: string) {
  if (t === "monthly") return "Monthly";
  if (t === "midterm") return "Midterm";
  if (t === "final") return "Final";
  return t;
}

function Page() {
  const { user } = useAuth();
  const [att, setAtt] = useState({ present: 0, absent: 0, total: 0 });
  const [marksCount, setMarksCount] = useState(0);
  const [upcoming, setUpcoming] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: stu } = await supabase.from("students").select("id, class_id").eq("user_id", user.id).maybeSingle();
      if (!stu) return;
      const today = startOfDay(new Date()).toISOString().slice(0, 10);
      const [a, m, ex] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", stu.id),
        supabase.from("marks").select("id", { count: "exact", head: true }).eq("student_id", stu.id),
        supabase.from("exams").select("*").gte("exam_date", today).order("exam_date", { ascending: true }).limit(10),
      ]);
      const present = a.data?.filter(x => x.status === "present").length ?? 0;
      const absent = a.data?.filter(x => x.status === "absent").length ?? 0;
      setAtt({ present, absent, total: a.data?.length ?? 0 });
      setMarksCount(m.count ?? 0);
      setUpcoming((ex.data ?? []).filter((e: any) => !e.class_id || e.class_id === stu.class_id));
    })();
  }, [user]);

  const pct = att.total > 0 ? Math.round((att.present / att.total) * 100) : 0;

  return (
    <DashboardShell title="Student Dashboard">
      <WelcomeBanner />
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Attendance %" value={`${pct}%`} icon={TrendingUp} gradient="success" />
        <StatCard label="Present Days" value={att.present} icon={CalendarCheck} gradient="primary" />
        <StatCard label="Upcoming Exams" value={upcoming.length} icon={CalendarClock} gradient="warning" />
        <StatCard label="Marks Recorded" value={marksCount} icon={Award} gradient="cyan" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Upcoming Exams</CardTitle>
            <Button asChild size="sm" variant="ghost"><Link to="/student/exams">View all <ArrowRight className="ml-1 h-3 w-3" /></Link></Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcoming.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No upcoming exams scheduled.</p>}
            {upcoming.slice(0, 5).map((e) => (
              <div key={e.id} className="rounded-lg border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{e.subject}</p>
                  </div>
                  <Badge variant="secondary">{examLabel(e.exam_type)}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><CalendarClock className="h-3 w-3" />{format(parseISO(e.exam_date), "PP")}{e.start_time ? ` · ${e.start_time.slice(0, 5)}` : ""}{e.duration_minutes ? ` · ${e.duration_minutes}m` : ""}</span>
                  {e.room && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{e.room}</span>}
                </div>
                {e.instructions && <p className="mt-2 text-xs text-muted-foreground">{e.instructions}</p>}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">Attendance Performance</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <RadialBarChart innerRadius="60%" outerRadius="90%" data={[{ name: "Attendance", value: pct, fill: "oklch(0.55 0.18 230)" }]} startAngle={90} endAngle={-270}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar background dataKey="value" cornerRadius={20} />
                <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" className="fill-foreground" fontSize={28} fontWeight={700}>{pct}%</text>
              </RadialBarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
