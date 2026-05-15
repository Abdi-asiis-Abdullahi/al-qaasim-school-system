import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { StatCard } from "@/components/StatCard";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, GraduationCap, KeyRound, Copy, Search, Eye, User } from "lucide-react";
import { toast } from "sonner";
import { AvatarUpload } from "@/components/AvatarUpload";

export const Route = createFileRoute("/admin/students")({
  component: () => <RoleGuard allow={["admin"]}><Page /></RoleGuard>,
});

interface Student {
  id: string; student_code: string; full_name: string; gender: string | null;
  phone: string | null; parent_name: string | null; parent_phone: string | null;
  address: string | null;
  class_id: string | null;
  user_id: string | null; avatar_url: string | null;
  email?: string | null;
}
interface Class { id: string; name: string; section: string }

const emptyForm = {
  student_code: "", full_name: "", gender: "male", phone: "", parent_name: "",
  parent_phone: "", address: "",
  class_id: "", email: "", password: "", avatar_url: "" as string,
};

function genPassword() {
  return Math.random().toString(36).slice(-4).toUpperCase() + Math.floor(1000 + Math.random() * 9000);
}

function Page() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);
  const [resetFor, setResetFor] = useState<Student | null>(null);
  const [resetPwd, setResetPwd] = useState("");

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState("name");

  const load = async () => {
    const [s, c, p] = await Promise.all([
      supabase.from("students").select("*").order("created_at", { ascending: false }),
      supabase.from("classes").select("*").order("name"),
      supabase.from("profiles").select("id, email"),
    ]);
    const emailMap = Object.fromEntries((p.data ?? []).map((r: any) => [r.id, r.email]));
    const merged = (s.data ?? []).map((row: any) => ({ ...row, email: row.user_id ? emailMap[row.user_id] ?? null : null })) as Student[];
    setStudents(merged);
    setClasses(c.data ?? []);
  };
  useEffect(() => { load(); }, []);

  const classMap = useMemo(() => Object.fromEntries(classes.map(c => [c.id, `${c.name} - ${c.section}`])), [classes]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let list = students.filter(s => {
      if (classFilter !== "all" && s.class_id !== classFilter) return false;
      if (!q) return true;
      return [s.full_name, s.student_code, s.phone, s.parent_name].some(v => v?.toLowerCase().includes(q));
    });
    if (sortBy === "name") list = [...list].sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (sortBy === "code") list = [...list].sort((a, b) => a.student_code.localeCompare(b.student_code));
    return list;
  }, [students, search, classFilter, sortBy]);

  const add = async () => {
    if (!form.student_code || !form.full_name || !form.email || !form.password) return toast.error("Code, name, email and password are required");
    if (form.password.length < 6) return toast.error("Password must be at least 6 characters");
    setSaving(true);
    if (form.parent_phone && !/^\+?[0-9 \-()]{6,20}$/.test(form.parent_phone)) {
      setSaving(false); return toast.error("Invalid parent phone format");
    }
    const { data: inserted, error } = await supabase.from("students").insert({
      student_code: form.student_code, full_name: form.full_name, gender: form.gender,
      phone: form.phone || null, parent_name: form.parent_name || null,
      parent_phone: form.parent_phone || null, address: form.address || null,
      class_id: form.class_id || null, avatar_url: form.avatar_url || null,
    }).select("id").single();
    if (error || !inserted) { setSaving(false); return toast.error(error?.message ?? "Insert failed"); }
    const { data: fnData, error: fnErr } = await supabase.functions.invoke("admin-create-user", {
      body: { email: form.email, password: form.password, full_name: form.full_name, role: "student", link_id: inserted.id },
    });
    setSaving(false);
    if (fnErr || (fnData as { error?: string })?.error) {
      await supabase.from("students").delete().eq("id", inserted.id);
      return toast.error((fnData as { error?: string })?.error ?? fnErr?.message ?? "Failed to create login");
    }
    toast.success("Student added with login");
    setCreds({ email: form.email, password: form.password });
    setOpen(false); setForm(emptyForm); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete this student?")) return;
    const { error } = await supabase.from("students").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); load(); }
  };

  const doReset = async () => {
    if (!resetFor || !resetFor.user_id) return;
    if (resetPwd.length < 6) return toast.error("Password too short");
    const { data, error } = await supabase.functions.invoke("admin-reset-password", {
      body: { user_id: resetFor.user_id, new_password: resetPwd },
    });
    if (error || (data as { error?: string })?.error) {
      return toast.error((data as { error?: string })?.error ?? error!.message);
    }
    toast.success("Password reset");
    setCreds({ email: resetFor.email ?? "", password: resetPwd });
    setResetFor(null); setResetPwd("");
  };

  return (
    <DashboardShell title="Students">
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Total Students" value={students.length} icon={GraduationCap} gradient="primary" />
        <StatCard label="Classes" value={classes.length} icon={GraduationCap} gradient="cyan" />
        <StatCard label="With Logins" value={students.filter(s => s.user_id).length} icon={KeyRound} gradient="success" />
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <CardTitle className="text-base">All Students</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8 w-56" placeholder="Search name, code, phone…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes</SelectItem>
                {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name} - {c.section}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="code">Sort: Code</SelectItem>
              </SelectContent>
            </Select>
            <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setForm({ ...emptyForm, password: genPassword() }); }}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-primary"><Plus className="mr-2 h-4 w-4" /> Add Student</Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add Student</DialogTitle>
                  <DialogDescription>Creates a student record and a login account in one step.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3">
                  <div className="flex justify-center py-2">
                    <AvatarUpload value={form.avatar_url || null} onChange={(url) => setForm({ ...form, avatar_url: url ?? "" })} folder="students" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Student Code</Label><Input value={form.student_code} onChange={e => setForm({ ...form, student_code: e.target.value })} /></div>
                    <div><Label>Gender</Label>
                      <Select value={form.gender} onValueChange={v => setForm({ ...form, gender: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem></SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div><Label>Full Name</Label><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
                    <div><Label>Parent Name</Label><Input value={form.parent_name} onChange={e => setForm({ ...form, parent_name: e.target.value })} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Parent Phone</Label><Input type="tel" inputMode="tel" placeholder="+1 234 567 8900" value={form.parent_phone} onChange={e => setForm({ ...form, parent_phone: e.target.value })} /></div>
                    <div><Label>Class</Label>
                      <Select value={form.class_id} onValueChange={v => setForm({ ...form, class_id: v })}>
                        <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                        <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name} - {c.section}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label>Address</Label>
                    <textarea className="mt-1 flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Full address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
                  </div>
                  <div className="rounded-md border bg-muted/30 p-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Login credentials</p>
                    <div className="grid gap-3">
                      <div><Label>Email</Label><Input type="email" placeholder="student@alqaasim.edu" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                      <div>
                        <Label>Password</Label>
                        <div className="flex gap-2">
                          <Input value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                          <Button type="button" variant="outline" size="sm" onClick={() => setForm({ ...form, password: genPassword() })}>Generate</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <DialogFooter><Button onClick={add} disabled={saving} className="bg-gradient-primary">{saving ? "Saving…" : "Save & create login"}</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Class</TableHead><TableHead>Gender</TableHead><TableHead>Phone</TableHead><TableHead>Parent</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(s => (
                  <TableRow key={s.id}>
                    <TableCell><Badge variant="secondary">{s.student_code}</Badge></TableCell>
                    <TableCell className="font-medium">
                      <Link to="/students/$studentId" params={{ studentId: s.id }} className="flex items-center gap-2 hover:underline">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-cyan text-xs text-primary-foreground">
                          {s.avatar_url ? <img src={s.avatar_url} alt="" className="h-full w-full object-cover" /> : <User className="h-4 w-4" />}
                        </span>
                        {s.full_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{s.email ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-muted-foreground">{s.class_id ? classMap[s.class_id] ?? "—" : "—"}</TableCell>
                    <TableCell>{s.gender}</TableCell>
                    <TableCell>{s.phone}</TableCell>
                    <TableCell>{s.parent_name}</TableCell>
                    <TableCell>{s.user_id ? <Badge className="bg-success text-success-foreground">Active</Badge> : <Badge variant="outline">No login</Badge>}</TableCell>
                    <TableCell className="text-right">
                      <Link to="/students/$studentId" params={{ studentId: s.id }}>
                        <Button variant="ghost" size="icon"><Eye className="h-4 w-4" /></Button>
                      </Link>
                      {s.user_id && (
                        <Button variant="ghost" size="icon" title="Reset password" onClick={() => { setResetFor(s); setResetPwd(genPassword()); }}>
                          <KeyRound className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => del(s.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && <TableRow><TableCell colSpan={9} className="py-10 text-center text-muted-foreground">No students match.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!creds} onOpenChange={(v) => !v && setCreds(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Login created</DialogTitle>
            <DialogDescription>Share these credentials with the student. They can sign in immediately.</DialogDescription>
          </DialogHeader>
          {creds && (
            <div className="space-y-2 rounded-md border bg-muted/40 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span><span className="text-muted-foreground">Email:</span> <strong>{creds.email}</strong></span>
                <Button size="icon" variant="ghost" onClick={() => navigator.clipboard.writeText(creds.email)}><Copy className="h-3.5 w-3.5" /></Button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span><span className="text-muted-foreground">Password:</span> <strong>{creds.password}</strong></span>
                <Button size="icon" variant="ghost" onClick={() => navigator.clipboard.writeText(creds.password)}><Copy className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={() => setCreds(null)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetFor} onOpenChange={v => !v && setResetFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>Existing passwords are encrypted and cannot be retrieved. Set a new one to share with the student.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label>{resetFor?.full_name} ({resetFor?.email ?? "no email on file"})</Label>
            <div className="flex gap-2">
              <Input value={resetPwd} onChange={e => setResetPwd(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => setResetPwd(genPassword())}>Generate</Button>
            </div>
          </div>
          <DialogFooter><Button onClick={doReset} className="bg-gradient-primary">Reset password</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
