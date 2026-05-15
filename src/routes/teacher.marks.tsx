import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/teacher/marks")({
  validateSearch: (s: Record<string, unknown>) => ({ examId: (s.examId as string) || "" }),
  component: () => <RoleGuard allow={["teacher", "admin"]}><Page /></RoleGuard>,
});

const MAX = { monthly: 10, midterm: 30, final: 50, re_exam: 50 } as const;
type ExamType = keyof typeof MAX;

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

interface Exam {
  id: string; title: string; subject: string; exam_type: ExamType;
  exam_date: string; class_id: string | null;
}
interface Student { id: string; full_name: string; student_code: string; class_id: string | null; }
interface Mark {
  id: string; student_id: string; subject: string; exam_type: ExamType;
  score: number; max_score: number; exam_date: string; exam_id: string | null;
  last_edited_at: string | null;
  students?: { full_name: string; student_code: string } | null;
}

function Page() {
  const { user } = useAuth();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const [exams, setExams] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string; section: string }[]>([]);
  const [classFilter, setClassFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [students, setStudents] = useState<Student[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [examId, setExamId] = useState<string>(search.examId || "");
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Mark | null>(null);
  const [editScore, setEditScore] = useState<string>("");

  const selectedExam = useMemo(() => exams.find((e) => e.id === examId) || null, [exams, examId]);
  const max = selectedExam ? MAX[selectedExam.exam_type] : 0;

  const filteredExams = useMemo(() => exams.filter((e) => {
    if (classFilter !== "all" && e.class_id !== classFilter) return false;
    if (typeFilter !== "all" && e.exam_type !== typeFilter) return false;
    return true;
  }), [exams, classFilter, typeFilter]);

  const loadExams = async () => {
    const [ex, cl] = await Promise.all([
      supabase.from("exams").select("*").order("exam_date", { ascending: false }),
      supabase.from("classes").select("*").order("name"),
    ]);
    setExams((ex.data ?? []) as Exam[]);
    setClasses(cl.data ?? []);
  };

  const loadMarks = async () => {
    const { data } = await supabase
      .from("marks")
      .select("*, students(full_name, student_code)")
      .order("created_at", { ascending: false })
      .limit(100);
    setMarks((data ?? []) as Mark[]);
  };

  useEffect(() => { loadExams(); loadMarks(); }, []);

  useEffect(() => {
    if (!selectedExam || !selectedExam.class_id) { setStudents([]); return; }
    supabase.from("students").select("id, full_name, student_code, class_id")
      .eq("class_id", selectedExam.class_id).order("full_name")
      .then(({ data }) => setStudents((data ?? []) as Student[]));
  }, [selectedExam]);

  useEffect(() => {
    if (search.examId && search.examId !== examId) setExamId(search.examId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.examId]);

  const onSelectExam = (id: string) => {
    setExamId(id);
    setScoreInputs({});
    navigate({ search: { examId: id } as any, replace: true });
  };

  const existingMarkFor = (studentId: string): Mark | undefined =>
    marks.find((m) => m.exam_id === examId && m.student_id === studentId);

  const saveScore = async (student: Student) => {
    if (!selectedExam) return;
    const raw = scoreInputs[student.id];
    if (raw === undefined || raw === "") return toast.error("Enter a score");
    const score = Number(raw);
    if (isNaN(score) || score < 0 || score > max) return toast.error(`Score must be 0-${max}`);

    const existing = existingMarkFor(student.id);
    if (existing) {
      const { error } = await supabase.from("marks").update({
        score, max_score: max,
        last_edited_by: user?.id ?? null,
      }).eq("id", existing.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("marks").insert({
        student_id: student.id,
        subject: selectedExam.subject,
        exam_type: selectedExam.exam_type,
        exam_id: selectedExam.id,
        exam_date: selectedExam.exam_date,
        score, max_score: max,
        entered_by: user?.id ?? null,
      });
      if (error) return toast.error(error.message);
    }
    toast.success(`Saved ${student.full_name}`);
    setScoreInputs((p) => ({ ...p, [student.id]: "" }));
    // Best-effort student notification
    const { data: stu } = await supabase.from("students").select("user_id").eq("id", student.id).maybeSingle();
    if (stu?.user_id) {
      await supabase.from("notifications").insert({
        user_id: stu.user_id,
        title: `New ${selectedExam.exam_type} mark posted`,
        body: `${selectedExam.subject}: ${score}/${max}`,
        type: "mark",
        link: "/student/exams",
      });
    }
    loadMarks();
  };

  const openEdit = (m: Mark) => { setEditing(m); setEditScore(String(m.score)); };

  const saveEdit = async () => {
    if (!editing) return;
    const score = Number(editScore);
    if (isNaN(score) || score < 0 || score > Number(editing.max_score)) {
      return toast.error(`Score must be 0-${editing.max_score}`);
    }
    const { error } = await supabase.from("marks").update({
      score, last_edited_by: user?.id ?? null,
    }).eq("id", editing.id);
    if (error) return toast.error(error.message);
    toast.success("Mark updated");
    setEditing(null); loadMarks();
  };

  const deleteMark = async (id: string) => {
    if (!confirm("Delete this mark? This cannot be undone.")) return;
    const { error } = await supabase.from("marks").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Mark deleted"); loadMarks();
  };

  const filteredMarks = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return marks;
    return marks.filter((m) =>
      [m.students?.full_name, m.students?.student_code, m.subject].join(" ").toLowerCase().includes(t)
    );
  }, [marks, q]);

  return (
    <DashboardShell title="Exam Marks">
      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">Enter Marks by Exam</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <Label>Class</Label>
              <Select value={classFilter} onValueChange={setClassFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All classes</SelectItem>
                  {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}-{c.section}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Exam Type</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="monthly">Monthly Exam</SelectItem>
                  <SelectItem value="midterm">Midterm Exam</SelectItem>
                  <SelectItem value="final">Final Exam</SelectItem>
                  <SelectItem value="re_exam">Re-Exam</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Select Exam</Label>
              <Select value={examId} onValueChange={onSelectExam}>
                <SelectTrigger><SelectValue placeholder="Choose a scheduled exam" /></SelectTrigger>
                <SelectContent>
                  {filteredExams.length === 0 && <div className="px-3 py-2 text-xs text-muted-foreground">No exams match</div>}
                  {filteredExams.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.title} · {e.subject} · {format(parseISO(e.exam_date), "PP")} ({examLabel(e.exam_type)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedExam && (
              <div className="md:col-span-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge>{examLabel(selectedExam.exam_type)}</Badge>
                <span>Max score: <strong className="text-foreground">{max}</strong></span>
                <span>· Date: <strong className="text-foreground">{format(parseISO(selectedExam.exam_date), "PP")}</strong></span>
              </div>
            )}
          </div>

          {selectedExam && (
            <div className="mt-5">
              {students.length === 0 ? (
                <p className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
                  {selectedExam.class_id ? "No students in the class for this exam." : "This exam has no class assigned. Ask admin to assign a class to load students."}
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Existing</TableHead>
                      <TableHead>New Score / {max}</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((s) => {
                      const existing = existingMarkFor(s.id);
                      return (
                        <TableRow key={s.id}>
                          <TableCell>
                            <div className="font-medium">{s.full_name}</div>
                            <div className="text-xs text-muted-foreground">{s.student_code}</div>
                          </TableCell>
                          <TableCell>
                            {existing ? (
                              <span className="text-sm">{existing.score}/{existing.max_score}</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input type="number" min={0} max={max} className="w-28"
                              value={scoreInputs[s.id] ?? (existing ? String(existing.score) : "")}
                              onChange={(e) => setScoreInputs((p) => ({ ...p, [s.id]: e.target.value }))}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" className="bg-gradient-primary" onClick={() => saveScore(s)}>
                              {existing ? "Update" : "Save"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">All Recorded Marks</CardTitle>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-7" />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>%</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Edited</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMarks.length === 0 && (
                <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">No marks yet.</TableCell></TableRow>
              )}
              {filteredMarks.map((m) => {
                const pct = (Number(m.score) / Number(m.max_score)) * 100;
                const g = gradeFor(pct);
                return (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.students?.full_name}</TableCell>
                    <TableCell>{m.subject}</TableCell>
                    <TableCell><Badge variant="secondary">{m.exam_type}</Badge></TableCell>
                    <TableCell>{m.score}/{m.max_score}</TableCell>
                    <TableCell>{Math.round(pct)}%</TableCell>
                    <TableCell><Badge className={g.color}>{g.grade}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {m.last_edited_at ? format(new Date(m.last_edited_at), "PP p") : "—"}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteMark(m.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Mark</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {editing.students?.full_name} · {editing.subject} · {editing.exam_type}
              </p>
              <div>
                <Label>Score (0 - {editing.max_score})</Label>
                <Input type="number" min={0} max={Number(editing.max_score)}
                  value={editScore} onChange={(e) => setEditScore(e.target.value)} />
              </div>
              {(() => {
                const s = Number(editScore);
                if (isNaN(s)) return null;
                const pct = (s / Number(editing.max_score)) * 100;
                const g = gradeFor(pct);
                return (
                  <div className="flex items-center gap-3 rounded-md border bg-muted/40 p-2 text-sm">
                    <Badge className={g.color}>{g.grade}</Badge>
                    <span>{Math.round(pct)}%</span>
                    <Badge variant={pct >= 40 ? "default" : "destructive"}>{pct >= 40 ? "Pass" : "Fail"}</Badge>
                  </div>
                );
              })()}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button className="bg-gradient-primary" onClick={saveEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
