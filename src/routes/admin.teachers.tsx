import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Copy, Search, KeyRound, User } from "lucide-react";
import { toast } from "sonner";
import { AvatarUpload } from "@/components/AvatarUpload";

export const Route = createFileRoute("/admin/teachers")({
  component: () => <RoleGuard allow={["admin"]}><Page /></RoleGuard>,
});

interface Teacher { id: string; teacher_code: string; full_name: string; subject: string | null; qualification: string | null; salary: number; phone: string | null; email: string | null; user_id: string | null; avatar_url: string | null }

const emptyForm = { teacher_code: "", full_name: "", subject: "", qualification: "", salary: "", phone: "", email: "", password: "", avatar_url: "" as string };
function genPassword() { return Math.random().toString(36).slice(-4).toUpperCase() + Math.floor(1000 + Math.random() * 9000); }

function Page() {
  const [list, setList] = useState<Teacher[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [resetFor, setResetFor] = useState<Teacher | null>(null);
  const [resetPwd, setResetPwd] = useState("");

  const load = async () => {
    const { data } = await supabase.from("teachers").select("*").order("created_at", { ascending: false });
    setList((data ?? []) as Teacher[]);
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let l = list.filter(t => !q || [t.full_name, t.teacher_code, t.subject, t.email, t.phone].some(v => v?.toLowerCase().includes(q)));
    if (sortBy === "name") l = [...l].sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (sortBy === "salary") l = [...l].sort((a, b) => b.salary - a.salary);
    return l;
  }, [list, search, sortBy]);

  const add = async () => {
    if (!form.teacher_code || !form.full_name || !form.email || !form.password) return toast.error("Code, name, email and password are required");
    if (form.password.length < 6) return toast.error("Password must be at least 6 characters");
    setSaving(true);
    const { data: inserted, error } = await supabase.from("teachers").insert({
      teacher_code: form.teacher_code, full_name: form.full_name, subject: form.subject || null,
      qualification: form.qualification || null, salary: Number(form.salary || 0),
      phone: form.phone || null, email: form.email, avatar_url: form.avatar_url || null,
    }).select("id").single();
    if (error || !inserted) { setSaving(false); return toast.error(error?.message ?? "Insert failed"); }
    const { data: fnData, error: fnErr } = await supabase.functions.invoke("admin-create-user", {
      body: { email: form.email, password: form.password, full_name: form.full_name, role: "teacher", link_id: inserted.id },
    });
    setSaving(false);
    if (fnErr || (fnData as { error?: string })?.error) {
      await supabase.from("teachers").delete().eq("id", inserted.id);
      return toast.error((fnData as { error?: string })?.error ?? fnErr?.message ?? "Failed to create login");
    }
    toast.success("Teacher added with login");
    setCreds({ email: form.email, password: form.password });
    setOpen(false); setForm(emptyForm); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete?")) return;
    const { error } = await supabase.from("teachers").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); load(); }
  };

  const doReset = async () => {
    if (!resetFor || !resetFor.user_id) return;
    if (resetPwd.length < 6) return toast.error("Password too short");
    const { data, error } = await supabase.functions.invoke("admin-reset-password", {
      body: { user_id: resetFor.user_id, new_password: resetPwd },
    });
    if (error || (data as { error?: string })?.error) return toast.error((data as { error?: string })?.error ?? error!.message);
    toast.success("Password reset");
    setCreds({ email: resetFor.email ?? "", password: resetPwd });
    setResetFor(null); setResetPwd("");
  };

  return (
    <DashboardShell title="Teachers">
      <Card className="shadow-card">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <CardTitle className="text-base">All Teachers</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8 w-56" placeholder="Search name, subject, email…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Sort: Name</SelectItem>
                <SelectItem value="salary">Sort: Salary</SelectItem>
              </SelectContent>
            </Select>
            <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setForm({ ...emptyForm, password: genPassword() }); }}>
              <DialogTrigger asChild><Button className="bg-gradient-primary"><Plus className="mr-2 h-4 w-4" />Add Teacher</Button></DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add Teacher</DialogTitle>
                  <DialogDescription>Creates a teacher record and a login account in one step.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3">
                  <div className="flex justify-center py-2">
                    <AvatarUpload value={form.avatar_url || null} onChange={(url) => setForm({ ...form, avatar_url: url ?? "" })} folder="teachers" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Teacher Code</Label><Input value={form.teacher_code} onChange={e => setForm({ ...form, teacher_code: e.target.value })} /></div>
                    <div><Label>Salary</Label><Input type="number" value={form.salary} onChange={e => setForm({ ...form, salary: e.target.value })} /></div>
                  </div>
                  <div><Label>Full Name</Label><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Subject</Label><Input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></div>
                    <div><Label>Qualification</Label><Input value={form.qualification} onChange={e => setForm({ ...form, qualification: e.target.value })} /></div>
                  </div>
                  <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="rounded-md border bg-muted/30 p-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Login credentials</p>
                    <div className="grid gap-3">
                      <div><Label>Email</Label><Input type="email" placeholder="teacher@alqaasim.edu" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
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
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Subject</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead><TableHead>Salary</TableHead><TableHead>Login</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {filtered.map(t => (
                  <TableRow key={t.id}>
                    <TableCell><Badge variant="secondary">{t.teacher_code}</Badge></TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-cyan text-xs text-primary-foreground">
                          {t.avatar_url ? <img src={t.avatar_url} alt="" className="h-full w-full object-cover" /> : <User className="h-4 w-4" />}
                        </span>
                        {t.full_name}
                      </div>
                    </TableCell>
                    <TableCell>{t.subject}</TableCell>
                    <TableCell className="text-xs">{t.email}</TableCell>
                    <TableCell>{t.phone}</TableCell>
                    <TableCell>${Number(t.salary).toLocaleString()}</TableCell>
                    <TableCell>{t.user_id ? <Badge className="bg-success text-success-foreground">Active</Badge> : <Badge variant="outline">No login</Badge>}</TableCell>
                    <TableCell className="text-right">
                      {t.user_id && (
                        <Button variant="ghost" size="icon" onClick={() => { setResetFor(t); setResetPwd(genPassword()); }} title="Reset password"><KeyRound className="h-4 w-4" /></Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => del(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">No teachers match.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!resetFor} onOpenChange={v => !v && setResetFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>Existing passwords are encrypted and cannot be retrieved. Set a new one to share with the teacher.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label>{resetFor?.full_name} ({resetFor?.email})</Label>
            <div className="flex gap-2">
              <Input value={resetPwd} onChange={e => setResetPwd(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => setResetPwd(genPassword())}>Generate</Button>
            </div>
          </div>
          <DialogFooter><Button onClick={doReset} className="bg-gradient-primary">Reset password</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!creds} onOpenChange={(v) => !v && setCreds(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Login credentials</DialogTitle>
            <DialogDescription>Share these credentials with the teacher.</DialogDescription>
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
    </DashboardShell>
  );
}
