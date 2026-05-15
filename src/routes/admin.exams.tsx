import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, CalendarClock, History } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/admin/exams")({
  component: () => <RoleGuard allow={["admin"]}><Page /></RoleGuard>,
});

interface Exam {
  id: string; title: string; exam_type: string; subject: string; exam_date: string;
  class_id: string | null; start_time: string | null; duration_minutes: number | null;
  room: string | null; instructions: string | null;
}
interface Class { id: string; name: string; section: string }

const empty = {
  title: "", exam_type: "monthly", subject: "",
  exam_date: new Date().toISOString().slice(0, 10),
  class_id: "all", start_time: "", duration_minutes: "", room: "", instructions: "",
};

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
  const [list, setList] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<Record<string, string>>({});
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<Exam | null>(null);
  const [editForm, setEditForm] = useState(empty);

  const load = async () => {
    const [e, c, m, p] = await Promise.all([
      supabase.from("exams").select("*").order("exam_date", { ascending: false }),
      supabase.from("classes").select("*").order("name"),
      supabase.from("marks").select("*, students(full_name, class_id)").order("exam_date", { ascending: false }),
      supabase.from("profiles").select("id, full_name"),
    ]);
    setList((e.data ?? []) as Exam[]);
    setClasses(c.data ?? []);
    setMarks(m.data ?? []);
    const tm: Record<string, string> = {};
    (p.data ?? []).forEach((x: any) => { tm[x.id] = x.full_name; });
    setTeachers(tm);
  };
  useEffect(() => { load(); }, []);

  const [pastClassFilter, setPastClassFilter] = useState<string>("all");
  const [pastTypeFilter, setPastTypeFilter] = useState<string>("all");
  const [pastSearch, setPastSearch] = useState("");
  const [pastPage, setPastPage] = useState(1);
  const pastPageSize = 10;
  const filteredMarks = marks.filter((m: any) => {
    if (pastClassFilter !== "all" && m.students?.class_id !== pastClassFilter) return false;
    if (pastTypeFilter !== "all" && m.exam_type !== pastTypeFilter) return false;
    const q = pastSearch.trim().toLowerCase();
    if (q && !`${m.students?.full_name ?? ""} ${m.subject}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const pastTotalPages = Math.max(1, Math.ceil(filteredMarks.length / pastPageSize));
  const pagedMarks = filteredMarks.slice((pastPage - 1) * pastPageSize, pastPage * pastPageSize);

  const add = async () => {
    if (!form.title || !form.subject) return toast.error("Title and subject required");
    const targetClassId = form.class_id && form.class_id !== "all" ? form.class_id : null;
    const { data: insertedExam, error } = await supabase.from("exams").insert({
      title: form.title, exam_type: form.exam_type as any,
      subject: form.subject, exam_date: form.exam_date, class_id: targetClassId,
      start_time: form.start_time || null,
      duration_minutes: form.duration_minutes ? Number(form.duration_minutes) : null,
      room: form.room || null, instructions: form.instructions || null,
    }).select("id").single();
    if (error || !insertedExam) { toast.error(error?.message ?? "Insert failed"); return; }

    const title = `New exam scheduled: ${form.title}`;
    const body = `${form.subject} — ${examLabel(form.exam_type)} on ${form.exam_date}${form.start_time ? ` at ${form.start_time}` : ""}`;

    if (targetClassId) {
      const { data: stus } = await supabase
        .from("students").select("user_id").eq("class_id", targetClassId).not("user_id", "is", null);
      const rows = (stus ?? [])
        .filter((s: any) => s.user_id)
        .map((s: any) => ({ user_id: s.user_id, title, body, type: "exam", link: "/student/exams", exam_id: insertedExam.id }));
      if (rows.length > 0) await supabase.from("notifications").insert(rows);
    } else {
      await supabase.from("notifications").insert({ title, body, type: "exam", link: "/student/exams", exam_id: insertedExam.id });
    }
    toast.success("Exam scheduled"); setForm(empty); load();
  };

  const openEdit = (e: Exam) => {
    setEditing(e);
    setEditForm({
      title: e.title, exam_type: e.exam_type, subject: e.subject,
      exam_date: e.exam_date, class_id: e.class_id ?? "",
      start_time: e.start_time ?? "", duration_minutes: e.duration_minutes?.toString() ?? "",
      room: e.room ?? "", instructions: e.instructions ?? "",
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { error } = await supabase.from("exams").update({
      title: editForm.title, exam_type: editForm.exam_type as any,
      subject: editForm.subject, exam_date: editForm.exam_date,
      class_id: editForm.class_id && editForm.class_id !== "all" ? editForm.class_id : null,
      start_time: editForm.start_time || null,
      duration_minutes: editForm.duration_minutes ? Number(editForm.duration_minutes) : null,
      room: editForm.room || null, instructions: editForm.instructions || null,
    }).eq("id", editing.id);
    if (error) toast.error(error.message);
    else { toast.success("Exam updated"); setEditing(null); load(); }
  };

  const del = async (id: string) => {
    if (!confirm("Delete this exam?")) return;
    const { error } = await supabase.from("exams").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); load(); }
  };

  const today = new Date().toISOString().slice(0, 10);
  const upcomingExams = list.filter((e) => e.exam_date >= today);
  const classMap = Object.fromEntries(classes.map(c => [c.id, `${c.name}-${c.section}`]));

  return (
    <DashboardShell title="Exams">
      <Tabs defaultValue="schedule">
        <TabsList>
          <TabsTrigger value="schedule"><CalendarClock className="mr-2 h-4 w-4" />Schedule & Upcoming</TabsTrigger>
          <TabsTrigger value="past"><History className="mr-2 h-4 w-4" />Past Results</TabsTrigger>
        </TabsList>

        <TabsContent value="schedule" className="mt-4 space-y-6">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Schedule Exam</CardTitle></CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-3">
                <div><Label>Title</Label><Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
                <div><Label>Subject</Label><Input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>
                <div><Label>Class</Label>
                  <Select value={form.class_id} onValueChange={v => setForm({ ...form, class_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select target" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Classes (whole school)</SelectItem>
                      {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}-{c.section}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Type</Label>
                  <Select value={form.exam_type} onValueChange={v => setForm({ ...form, exam_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly Exam (10)</SelectItem>
                      <SelectItem value="midterm">Midterm Exam (30)</SelectItem>
                      <SelectItem value="final">Final Exam (50)</SelectItem>
                      <SelectItem value="re_exam">Re-Exam (50)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Date</Label><Input type="date" value={form.exam_date} onChange={e => setForm({ ...form, exam_date: e.target.value })} /></div>
                <div><Label>Start time</Label><Input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></div>
                <div><Label>Duration (min)</Label><Input type="number" value={form.duration_minutes} onChange={e => setForm({ ...form, duration_minutes: e.target.value })} /></div>
                <div><Label>Room</Label><Input value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} /></div>
                <div className="flex items-end"><Button onClick={add} className="bg-gradient-primary w-full"><Plus className="mr-2 h-4 w-4" />Schedule</Button></div>
                <div className="md:col-span-3"><Label>Instructions</Label><Textarea value={form.instructions} onChange={e => setForm({ ...form, instructions: e.target.value })} placeholder="Bring calculator, ID card…" /></div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Scheduled Exams</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Subject</TableHead><TableHead>Class</TableHead><TableHead>Type</TableHead><TableHead>Date & Time</TableHead><TableHead>Room</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {list.map(e => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell>{e.subject}</TableCell>
                      <TableCell>{e.class_id ? classMap[e.class_id] ?? "—" : "—"}</TableCell>
                      <TableCell><Badge>{examLabel(e.exam_type)}</Badge></TableCell>
                      <TableCell>
                        <div className="text-sm">{format(parseISO(e.exam_date), "PP")}</div>
                        {e.start_time && <div className="text-xs text-muted-foreground">{e.start_time.slice(0, 5)}{e.duration_minutes ? ` · ${e.duration_minutes}m` : ""}</div>}
                      </TableCell>
                      <TableCell>{e.room ?? "—"}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => del(e.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {list.length === 0 && <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No exams scheduled.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="past" className="mt-4">
          <Card className="shadow-card">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base">Published exam results</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Input placeholder="Search student or subject…" className="w-56" value={pastSearch} onChange={e => { setPastSearch(e.target.value); setPastPage(1); }} />
                <Select value={pastClassFilter} onValueChange={v => { setPastClassFilter(v); setPastPage(1); }}>
                  <SelectTrigger className="w-44"><SelectValue placeholder="Class" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All classes</SelectItem>
                    {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}-{c.section}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={pastTypeFilter} onValueChange={v => { setPastTypeFilter(v); setPastPage(1); }}>
                  <SelectTrigger className="w-40"><SelectValue placeholder="Type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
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
                <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Score</TableHead><TableHead>%</TableHead><TableHead>Grade</TableHead><TableHead>Status</TableHead><TableHead>Teacher</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                <TableBody>
                  {pagedMarks.length === 0 && <TableRow><TableCell colSpan={9} className="py-10 text-center text-muted-foreground">No results match the filters.</TableCell></TableRow>}
                  {pagedMarks.map((m: any) => {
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
                        <TableCell className="text-muted-foreground">{teachers[m.entered_by ?? ""] ?? "—"}</TableCell>
                        <TableCell>{m.exam_date}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <div className="mt-3 flex items-center justify-between text-sm text-muted-foreground">
                <span>{filteredMarks.length} result(s)</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={pastPage <= 1} onClick={() => setPastPage(p => Math.max(1, p - 1))}>Previous</Button>
                  <span>Page {pastPage} / {pastTotalPages}</span>
                  <Button variant="outline" size="sm" disabled={pastPage >= pastTotalPages} onClick={() => setPastPage(p => Math.min(pastTotalPages, p + 1))}>Next</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!editing} onOpenChange={v => !v && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Exam</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div><Label>Title</Label><Input value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Subject</Label><Input value={editForm.subject} onChange={e => setEditForm({ ...editForm, subject: e.target.value })} /></div>
              <div><Label>Date</Label><Input type="date" value={editForm.exam_date} onChange={e => setEditForm({ ...editForm, exam_date: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Type</Label>
                <Select value={editForm.exam_type} onValueChange={v => setEditForm({ ...editForm, exam_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly Exam</SelectItem>
                    <SelectItem value="midterm">Midterm Exam</SelectItem>
                    <SelectItem value="final">Final Exam</SelectItem>
                    <SelectItem value="re_exam">Re-Exam</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Class</Label>
                <Select value={editForm.class_id || "all"} onValueChange={v => setEditForm({ ...editForm, class_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}-{c.section}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Start time</Label><Input type="time" value={editForm.start_time} onChange={e => setEditForm({ ...editForm, start_time: e.target.value })} /></div>
              <div><Label>Duration (min)</Label><Input type="number" value={editForm.duration_minutes} onChange={e => setEditForm({ ...editForm, duration_minutes: e.target.value })} /></div>
              <div><Label>Room</Label><Input value={editForm.room} onChange={e => setEditForm({ ...editForm, room: e.target.value })} /></div>
            </div>
            <div><Label>Instructions</Label><Textarea value={editForm.instructions} onChange={e => setEditForm({ ...editForm, instructions: e.target.value })} /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit} className="bg-gradient-primary">Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
