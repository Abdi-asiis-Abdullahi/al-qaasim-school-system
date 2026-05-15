import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

export const Route = createFileRoute("/admin/reports")({
  component: () => <RoleGuard allow={["admin"]}><Page /></RoleGuard>,
});

function Page() {
  const [att, setAtt] = useState({ present: 0, absent: 0, late: 0 });
  const [marks, setMarks] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const { data: a } = await supabase.from("attendance").select("status");
      const present = a?.filter(x => x.status === "present").length ?? 0;
      const absent = a?.filter(x => x.status === "absent").length ?? 0;
      const late = a?.filter(x => x.status === "late").length ?? 0;
      setAtt({ present, absent, late });
      const { data: m } = await supabase.from("marks").select("subject, score, max_score");
      setMarks(m ?? []);
    })();
  }, []);

  const pieData = [
    { name: "Present", value: att.present, color: "oklch(0.65 0.16 155)" },
    { name: "Absent", value: att.absent, color: "oklch(0.58 0.22 25)" },
    { name: "Late", value: att.late, color: "oklch(0.78 0.16 75)" },
  ];

  const subjectAvg = Object.values(
    marks.reduce<Record<string, { subject: string; total: number; count: number }>>((acc, m) => {
      const k = m.subject;
      if (!acc[k]) acc[k] = { subject: k, total: 0, count: 0 };
      acc[k].total += (Number(m.score) / Number(m.max_score)) * 100;
      acc[k].count += 1;
      return acc;
    }, {})
  ).map(s => ({ subject: s.subject, avg: Math.round(s.total / s.count) }));

  return (
    <DashboardShell title="Reports & Analytics">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">Attendance Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader><CardTitle className="text-base">Subject Average %</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={subjectAvg}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.015 240)" />
                <XAxis dataKey="subject" stroke="oklch(0.48 0.04 250)" fontSize={12} />
                <YAxis stroke="oklch(0.48 0.04 250)" fontSize={12} />
                <Tooltip />
                <Bar dataKey="avg" fill="oklch(0.32 0.13 256)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
