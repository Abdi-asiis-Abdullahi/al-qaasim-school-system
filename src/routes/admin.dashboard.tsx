import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { WelcomeBanner } from "@/components/WelcomeBanner";
import { supabase } from "@/integrations/supabase/client";
import { Users, GraduationCap, Wallet, BookMarked, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, Legend } from "recharts";

export const Route = createFileRoute("/admin/dashboard")({
  component: () => <RoleGuard allow={["admin"]}><AdminDashboard /></RoleGuard>,
});

function AdminDashboard() {
  const [stats, setStats] = useState({ students: 0, teachers: 0, classes: 0, feesCollected: 0, feesPending: 0 });

  useEffect(() => {
    (async () => {
      const [s, t, c, fees] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }),
        supabase.from("teachers").select("id", { count: "exact", head: true }),
        supabase.from("classes").select("id", { count: "exact", head: true }),
        supabase.from("fees").select("amount, paid_amount, status"),
      ]);
      const collected = fees.data?.reduce((acc, f) => acc + Number(f.paid_amount || 0), 0) ?? 0;
      const pending = fees.data?.filter((f) => f.status !== "paid").reduce((a, f) => a + (Number(f.amount) - Number(f.paid_amount || 0)), 0) ?? 0;
      setStats({
        students: s.count ?? 0, teachers: t.count ?? 0, classes: c.count ?? 0,
        feesCollected: collected, feesPending: pending,
      });
    })();
  }, []);

  const attendanceData = [
    { day: "Mon", present: 92 }, { day: "Tue", present: 88 }, { day: "Wed", present: 95 },
    { day: "Thu", present: 90 }, { day: "Fri", present: 93 }, { day: "Sat", present: 85 },
  ];
  const financeData = [
    { month: "Jan", collected: 45000, pending: 8000 }, { month: "Feb", collected: 52000, pending: 6000 },
    { month: "Mar", collected: 48000, pending: 12000 }, { month: "Apr", collected: 61000, pending: 5000 },
    { month: "May", collected: 58000, pending: 9000 }, { month: "Jun", collected: 67000, pending: 4000 },
  ];

  return (
    <DashboardShell title="Admin Dashboard">
      <WelcomeBanner />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Students" value={stats.students} icon={GraduationCap} hint="Enrolled" gradient="primary" />
        <StatCard label="Total Teachers" value={stats.teachers} icon={Users} hint="Active staff" gradient="cyan" />
        <StatCard label="Classes" value={stats.classes} icon={BookMarked} hint="In session" gradient="warning" />
        <StatCard label="Fees Collected" value={`$${stats.feesCollected.toLocaleString()}`} icon={Wallet} hint={`$${stats.feesPending.toLocaleString()} pending`} gradient="success" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-accent" /> Weekly Attendance %
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={attendanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.015 240)" />
                <XAxis dataKey="day" stroke="oklch(0.48 0.04 250)" fontSize={12} />
                <YAxis stroke="oklch(0.48 0.04 250)" fontSize={12} />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Bar dataKey="present" fill="oklch(0.55 0.18 230)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-base">Finance Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={financeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.015 240)" />
                <XAxis dataKey="month" stroke="oklch(0.48 0.04 250)" fontSize={12} />
                <YAxis stroke="oklch(0.48 0.04 250)" fontSize={12} />
                <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }} />
                <Legend />
                <Line type="monotone" dataKey="collected" stroke="oklch(0.32 0.13 256)" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="pending" stroke="oklch(0.78 0.16 75)" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
