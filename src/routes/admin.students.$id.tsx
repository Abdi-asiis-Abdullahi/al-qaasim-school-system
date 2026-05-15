import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { format, isWithinInterval, parseISO, startOfDay, startOfMonth, startOfYear } from "date-fns";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { ArrowLeft, BookMarked, CalendarRange, CheckCircle2, Printer, UserSquare2, Wallet, XCircle } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/students/$id")({
  component: () => {
    const { id } = Route.useParams();
    return <RoleGuard allow={["admin"]}><StudentProfilePage studentId={id} /></RoleGuard>;
  },
});

type FilterMode = "all" | "day" | "month" | "year" | "custom";

type StudentRow = {
  id: string;
  full_name: string;
  student_code: string;
  gender: string | null;
  phone: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  address: string | null;
  class_id: string | null;
  user_id: string | null;
  avatar_url: string | null;
  admission_date: string;
};

type ClassRow = { id: string; name: string; section: string };
type ProfileRow = { email: string | null; phone: string | null };
type TeacherRow = { id: string; full_name: string; subject: string | null };

type AttendanceRow = {
  id: string;
  date: string;
  status: string;
  class_id: string | null;
  marked_by: string | null;
};

type FeeRow = {
  id: string;
  month: string;
  amount: number;
  paid_amount: number;
  status: string;
  paid_date: string | null;
  due_date: string | null;
  created_at: string;
};

type MarkRow = {
  id: string;
  subject: string;
  exam_type: "monthly" | "midterm" | "final";
  exam_date: string;
  score: number;
  max_score: number;
  entered_by: string | null;
  exam_id?: string | null;
};

const financeBadge: Record<string, string> = {
  paid: "bg-success text-success-foreground",
  partial: "bg-warning text-warning-foreground",
  pending: "bg-warning text-warning-foreground",
  unpaid: "bg-destructive text-destructive-foreground",
};

function gradeFor(percent: number) {
  if (percent >= 90) return { label: "A+", pass: true };
  if (percent >= 80) return { label: "A", pass: true };
  if (percent >= 70) return { label: "B", pass: true };
  if (percent >= 60) return { label: "C", pass: true };
  if (percent >= 50) return { label: "D", pass: true };
  return { label: "F", pass: false };
}

function examLabel(examType: string) {
  if (examType === "monthly") return "Monthly Exam";
  if (examType === "midterm") return "Midterm Exam";
  if (examType === "final") return "Final Exam";
  return examType;
}

function sameDay(left: Date, right: Date) {
  return left.toDateString() === right.toDateString();
}

export function StudentProfilePage({ studentId }: { studentId: string }) {
  const id = studentId;
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentRow | null>(null);
  const [klass, setKlass] = useState<ClassRow | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [fees, setFees] = useState<FeeRow[]>([]);
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [teachers, setTeachers] = useState<Record<string, TeacherRow>>({});
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [filterDay, setFilterDay] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);

      const { data: studentRow } = await supabase
        .from("students")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!mounted) return;
      setStudent((studentRow as StudentRow | null) ?? null);

      if (!studentRow) {
        setKlass(null);
        setProfile(null);
        setAttendance([]);
        setFees([]);
        setMarks([]);
        setTeachers({});
        setLoading(false);
        return;
      }

      const classPromise = studentRow.class_id
        ? supabase.from("classes").select("*").eq("id", studentRow.class_id).maybeSingle()
        : Promise.resolve({ data: null });
      const profilePromise = studentRow.user_id
        ? supabase.from("profiles").select("email, phone").eq("id", studentRow.user_id).maybeSingle()
        : Promise.resolve({ data: null });

      const [classRes, profileRes, attendanceRes, feeRes, markRes, teacherRes] = await Promise.all([
        classPromise,
        profilePromise,
        supabase.from("attendance").select("id, date, status, class_id, marked_by").eq("student_id", id).order("date", { ascending: false }),
        supabase.from("fees").select("id, month, amount, paid_amount, status, paid_date, due_date, created_at").eq("student_id", id).order("created_at", { ascending: false }),
        supabase.from("marks").select("id, subject, exam_type, exam_date, score, max_score, entered_by, exam_id").eq("student_id", id).order("exam_date", { ascending: false }),
        supabase.from("teachers").select("id, full_name, subject"),
      ]);

      if (!mounted) return;

      const teacherMap = Object.fromEntries(((teacherRes.data ?? []) as TeacherRow[]).map((teacher) => [teacher.id, teacher]));

      setKlass((classRes.data as ClassRow | null) ?? null);
      setProfile((profileRes.data as ProfileRow | null) ?? null);
      setAttendance((attendanceRes.data ?? []) as AttendanceRow[]);
      setFees((feeRes.data ?? []) as FeeRow[]);
      setMarks((markRes.data ?? []) as MarkRow[]);
      setTeachers(teacherMap);
      setLoading(false);
    };

    load();

    return () => {
      mounted = false;
    };
  }, [id]);

  const matchesFilter = (dateValue?: string | null) => {
    if (!dateValue) return filterMode === "all";
    const value = parseISO(dateValue);
    const now = new Date();

    if (filterMode === "all") return true;
    if (filterMode === "day") return filterDay ? sameDay(value, parseISO(filterDay)) : sameDay(value, now);
    if (filterMode === "month") return value >= startOfMonth(now);
    if (filterMode === "year") return value >= startOfYear(now);
    if (filterMode === "custom") {
      if (!rangeFrom && !rangeTo) return true;
      const start = rangeFrom ? startOfDay(parseISO(rangeFrom)) : new Date("1900-01-01");
      const end = rangeTo ? startOfDay(parseISO(rangeTo)) : new Date("2999-12-31");
      return isWithinInterval(value, { start, end });
    }
    return true;
  };

  const filteredAttendance = useMemo(() => attendance.filter((row) => matchesFilter(row.date)), [attendance, filterMode, filterDay, rangeFrom, rangeTo]);
  const filteredFees = useMemo(() => fees.filter((row) => matchesFilter(row.paid_date ?? row.created_at ?? row.due_date)), [fees, filterMode, filterDay, rangeFrom, rangeTo]);
  const filteredMarks = useMemo(() => marks.filter((row) => matchesFilter(row.exam_date)), [marks, filterMode, filterDay, rangeFrom, rangeTo]);

  const presentDays = filteredAttendance.filter((row) => row.status === "present").length;
  const absentDays = filteredAttendance.filter((row) => row.status === "absent").length;
  const lateDays = filteredAttendance.filter((row) => row.status === "late").length;
  const attendancePercent = filteredAttendance.length ? Math.round((presentDays / filteredAttendance.length) * 100) : 0;
  const totalBilled = filteredFees.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const totalPaid = filteredFees.reduce((sum, row) => sum + Number(row.paid_amount || 0), 0);
  const remainingBalance = totalBilled - totalPaid;
  const averagePercent = filteredMarks.length
    ? Math.round(filteredMarks.reduce((sum, row) => sum + (Number(row.score) / Number(row.max_score || 1)) * 100, 0) / filteredMarks.length)
    : 0;

  const attendanceChartData = [
    { name: "Present", value: presentDays, color: "var(--color-success)" },
    { name: "Absent", value: absentDays, color: "var(--color-destructive)" },
    { name: "Late", value: lateDays, color: "var(--color-warning)" },
  ];

  const financeChartData = filteredFees
    .slice()
    .reverse()
    .map((row) => ({
      label: row.month,
      paid: Number(row.paid_amount || 0),
      remaining: Number(row.amount || 0) - Number(row.paid_amount || 0),
    }));

  const examChartData = filteredMarks
    .slice()
    .reverse()
    .map((row) => ({
      label: `${row.subject} ${row.exam_type}`,
      percent: Math.round((Number(row.score) / Number(row.max_score || 1)) * 100),
    }));

  const activityRows = useMemo(() => {
    const attendanceItems = filteredAttendance.map((row) => ({
      id: `attendance-${row.id}`,
      date: row.date,
      category: "Attendance",
      detail: `Marked ${row.status}`,
    }));
    const financeItems = filteredFees.map((row) => ({
      id: `fee-${row.id}`,
      date: row.paid_date ?? row.created_at,
      category: "Finance",
      detail: `${row.month} · ${row.status} · Paid ${Number(row.paid_amount).toLocaleString()}`,
    }));
    const examItems = filteredMarks.map((row) => ({
      id: `mark-${row.id}`,
      date: row.exam_date,
      category: "Exam",
      detail: `${row.subject} · ${examLabel(row.exam_type)} · ${row.score}/${row.max_score}`,
    }));
    return [...attendanceItems, ...financeItems, ...examItems].sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredAttendance, filteredFees, filteredMarks]);

  const handlePrint = () => window.print();

  if (loading) {
    return <DashboardShell title="Student Profile"><div className="p-8 text-sm text-muted-foreground">Loading student profile…</div></DashboardShell>;
  }

  if (!student) {
    return (
      <DashboardShell title="Student Profile">
        <Card className="shadow-card">
          <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
            <UserSquare2 className="h-12 w-12 text-muted-foreground" />
            <div>
              <h2 className="text-lg font-semibold">Student not found</h2>
              <p className="text-sm text-muted-foreground">The selected student record could not be loaded.</p>
            </div>
            <Link to="/admin/students"><Button variant="outline">Back to Students</Button></Link>
          </CardContent>
        </Card>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      title={`${student.full_name} · Profile`}
      headerActions={
        <Button variant="outline" size="sm" onClick={handlePrint}>
          <Printer className="mr-2 h-4 w-4" />
          Print
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between print:hidden">
          <div className="flex items-center gap-3">
            <Link to="/admin/students">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Students
              </Button>
            </Link>
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Dedicated student dashboard</p>
              <h2 className="text-xl font-semibold tracking-tight">{student.full_name}</h2>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:flex xl:flex-wrap xl:items-end">
            <div className="space-y-1">
              <Label className="text-xs">Filter</Label>
              <Select value={filterMode} onValueChange={(value: FilterMode) => setFilterMode(value)}>
                <SelectTrigger className="w-full xl:w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="day">Day</SelectItem>
                  <SelectItem value="month">Month</SelectItem>
                  <SelectItem value="year">Year</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {filterMode === "day" && (
              <div className="space-y-1">
                <Label className="text-xs">Select day</Label>
                <Input type="date" value={filterDay} onChange={(event) => setFilterDay(event.target.value)} className="xl:w-40" />
              </div>
            )}

            {filterMode === "custom" && (
              <>
                <div className="space-y-1">
                  <Label className="text-xs">From</Label>
                  <Input type="date" value={rangeFrom} onChange={(event) => setRangeFrom(event.target.value)} className="xl:w-40" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">To</Label>
                  <Input type="date" value={rangeTo} onChange={(event) => setRangeTo(event.target.value)} className="xl:w-40" />
                </div>
              </>
            )}
          </div>
        </div>

        <Card className="shadow-card overflow-hidden">
          <CardContent className="p-0">
            <div className="grid gap-0 lg:grid-cols-[1.25fr_0.95fr]">
              <div className="bg-gradient-hero p-6 text-primary-foreground sm:p-8">
                <div className="flex flex-col gap-5 md:flex-row md:items-center">
                  <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/10 text-3xl font-semibold shadow-glow">
                    {student.avatar_url ? (
                      <img src={student.avatar_url} alt={student.full_name} className="h-full w-full object-cover" />
                    ) : (
                      student.full_name.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{student.full_name}</h1>
                      <Badge className="border-white/15 bg-white/10 text-primary-foreground">{student.student_code}</Badge>
                    </div>
                    <p className="max-w-2xl text-sm text-primary-foreground/80">
                      Full student profile with attendance, finance, exam performance, and recent activity history for Al-Qaasim School.
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs text-primary-foreground/80">
                      <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1">{klass ? `${klass.name} · Section ${klass.section}` : "Class unassigned"}</span>
                      <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1">Admission {format(parseISO(student.admission_date), "PPP")}</span>
                      <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1">{student.user_id ? "Portal active" : "No login linked"}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Email</p>
                  <p className="mt-1 text-sm font-medium">{profile?.email ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Phone</p>
                  <p className="mt-1 text-sm font-medium">{student.phone ?? profile?.phone ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Parent / Guardian</p>
                  <p className="mt-1 text-sm font-medium">{student.parent_name ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Parent Phone</p>
                  <p className="mt-1 text-sm font-medium">{student.parent_phone ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Gender</p>
                  <p className="mt-1 text-sm font-medium capitalize">{student.gender ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Address</p>
                  <p className="mt-1 text-sm font-medium">{student.address ?? "—"}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Attendance Rate" value={`${attendancePercent}%`} icon={CheckCircle2} hint={`${presentDays} present / ${absentDays} absent`} gradient="success" />
          <StatCard label="Total Paid" value={`$${totalPaid.toLocaleString()}`} icon={Wallet} hint={`${filteredFees.length} payment records`} gradient="primary" />
          <StatCard label="Remaining Balance" value={`$${remainingBalance.toLocaleString()}`} icon={XCircle} hint={`${totalBilled.toLocaleString()} billed`} gradient={remainingBalance > 0 ? "warning" : "success"} />
          <StatCard label="Average Exam Score" value={`${averagePercent}%`} icon={BookMarked} hint={`Grade ${gradeFor(averagePercent).label}`} gradient="cyan" />
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <Tabs defaultValue="attendance" className="space-y-4">
            <TabsList className="grid w-full grid-cols-4 lg:w-fit">
              <TabsTrigger value="attendance">Attendance</TabsTrigger>
              <TabsTrigger value="finance">Finance</TabsTrigger>
              <TabsTrigger value="exams">Exams</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>

            <TabsContent value="attendance" className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
                <Card className="shadow-card">
                  <CardHeader><CardTitle className="text-base">Attendance breakdown</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={attendanceChartData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84}>
                          {attendanceChartData.map((entry) => <Cell key={entry.name} fill={`oklch(from ${entry.color} l c h)`} />)}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="shadow-card">
                  <CardHeader><CardTitle className="text-base">Attendance history</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Class</TableHead>
                          <TableHead>Teacher</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAttendance.map((row) => {
                          const teacher = row.marked_by ? Object.values(teachers).find((item) => item.id === row.marked_by || item.subject === null) : null;
                          return (
                            <TableRow key={row.id}>
                              <TableCell>{format(parseISO(row.date), "PPP")}</TableCell>
                              <TableCell>
                                <Badge className={row.status === "present" ? "bg-success text-success-foreground" : row.status === "late" ? "bg-warning text-warning-foreground" : "bg-destructive text-destructive-foreground"}>
                                  {row.status}
                                </Badge>
                              </TableCell>
                              <TableCell>{klass ? `${klass.name} · ${klass.section}` : "—"}</TableCell>
                              <TableCell>{teacher?.full_name ?? "Recorded by staff"}</TableCell>
                            </TableRow>
                          );
                        })}
                        {filteredAttendance.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">No attendance records in this range.</TableCell></TableRow>}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="finance" className="space-y-4">
              <Card className="shadow-card">
                <CardHeader><CardTitle className="text-base">Payment analytics</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={financeChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="paid" fill="var(--color-success)" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="remaining" fill="var(--color-destructive)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              <Card className="shadow-card">
                <CardHeader><CardTitle className="text-base">Finance history</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Paid</TableHead>
                        <TableHead>Balance</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Paid Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredFees.map((row) => {
                        const balance = Number(row.amount || 0) - Number(row.paid_amount || 0);
                        return (
                          <TableRow key={row.id}>
                            <TableCell className="font-medium">{row.month}</TableCell>
                            <TableCell>${Number(row.amount).toLocaleString()}</TableCell>
                            <TableCell>${Number(row.paid_amount).toLocaleString()}</TableCell>
                            <TableCell>${balance.toLocaleString()}</TableCell>
                            <TableCell><Badge className={financeBadge[row.status] ?? "bg-muted text-muted-foreground"}>{row.status}</Badge></TableCell>
                            <TableCell>{row.paid_date ? format(parseISO(row.paid_date), "PPP") : "—"}</TableCell>
                          </TableRow>
                        );
                      })}
                      {filteredFees.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No finance records in this range.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="exams" className="space-y-4">
              <Card className="shadow-card">
                <CardHeader><CardTitle className="text-base">Performance trend</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={examChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" hide />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Line type="monotone" dataKey="percent" stroke="var(--color-primary)" strokeWidth={3} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              <Card className="shadow-card">
                <CardHeader><CardTitle className="text-base">Exam history</CardTitle></CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Subject</TableHead>
                        <TableHead>Exam Type</TableHead>
                        <TableHead>Marks</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Pass / Fail</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMarks.map((row) => {
                        const percent = Math.round((Number(row.score) / Number(row.max_score || 1)) * 100);
                        const grade = gradeFor(percent);
                        return (
                          <TableRow key={row.id}>
                            <TableCell>{format(parseISO(row.exam_date), "PPP")}</TableCell>
                            <TableCell className="font-medium">{row.subject}</TableCell>
                            <TableCell><Badge variant="secondary">{examLabel(row.exam_type)}</Badge></TableCell>
                            <TableCell>{row.score}/{row.max_score} · {percent}%</TableCell>
                            <TableCell><Badge>{grade.label}</Badge></TableCell>
                            <TableCell>
                              <Badge className={grade.pass ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground"}>
                                {grade.pass ? "Pass" : "Fail"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {filteredMarks.length === 0 && <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No exam records in this range.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="activity">
              <Card className="shadow-card">
                <CardHeader><CardTitle className="text-base">Activity log</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {activityRows.map((row) => (
                      <div key={row.id} className="flex items-start justify-between gap-4 rounded-lg border bg-muted/30 p-4">
                        <div>
                          <p className="text-sm font-medium">{row.category}</p>
                          <p className="text-sm text-muted-foreground">{row.detail}</p>
                        </div>
                        <p className="shrink-0 text-xs text-muted-foreground">{format(parseISO(row.date), "PPP")}</p>
                      </div>
                    ))}
                    {activityRows.length === 0 && <div className="py-10 text-center text-sm text-muted-foreground">No activity found in this range.</div>}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="space-y-4">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base"><CalendarRange className="h-4 w-4 text-accent" />Profile summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Attendance records</span>
                  <strong>{filteredAttendance.length}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Finance records</span>
                  <strong>{filteredFees.length}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Exam entries</span>
                  <strong>{filteredMarks.length}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Filter applied</span>
                  <strong className="capitalize">{filterMode === "custom" ? "Custom range" : filterMode}</strong>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-card print:hidden">
              <CardHeader><CardTitle className="text-base">Reporting</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>This dedicated profile page is ready for printing or PDF export with the active date filters applied.</p>
                <Button onClick={handlePrint} className="w-full bg-gradient-primary">
                  <Printer className="mr-2 h-4 w-4" />
                  Export / Print report
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}