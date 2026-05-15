import { createFileRoute } from "@tanstack/react-router";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Wallet, TrendingUp, TrendingDown, Plus, Pencil, Search } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/finance")({
  component: () => <RoleGuard allow={["admin"]}><Page /></RoleGuard>,
});

type FeeStatus = "paid" | "pending" | "unpaid" | "partial";

function computeStatus(amount: number, paid: number): FeeStatus {
  if (paid >= amount && amount > 0) return "paid";
  if (paid > 0 && paid < amount) return "partial";
  return "unpaid";
}

const statusColor: Record<string, string> = {
  paid: "bg-success text-success-foreground",
  partial: "bg-warning text-warning-foreground",
  pending: "bg-warning text-warning-foreground",
  unpaid: "bg-destructive text-destructive-foreground",
};

function Page() {
  const [students, setStudents] = useState<{ id: string; full_name: string; student_code: string; class_id: string | null }[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string; section: string }[]>([]);
  const [teachers, setTeachers] = useState<{ id: string; full_name: string; teacher_code: string; salary: number }[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [salaries, setSalaries] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [salTeacherQ, setSalTeacherQ] = useState("");
  const [salMonthQ, setSalMonthQ] = useState("");
  const [salStatus, setSalStatus] = useState("all");

  const [feeForm, setFeeForm] = useState({ student_id: "", amount: "", paid_amount: "", month: new Date().toLocaleString("en", { month: "long", year: "numeric" }) });
  const [salForm, setSalForm] = useState({ teacher_id: "", amount: "", month: new Date().toLocaleString("en", { month: "long", year: "numeric" }) });

  const [editFee, setEditFee] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ amount: "", paid_amount: "", month: "" });

  const load = async () => {
    const [s, c, t, f, sl] = await Promise.all([
      supabase.from("students").select("id, full_name, student_code, class_id").order("full_name"),
      supabase.from("classes").select("*").order("name"),
      supabase.from("teachers").select("id, full_name, teacher_code, salary, subject").order("full_name"),
      supabase.from("fees").select("*, students(full_name, student_code, class_id)").order("created_at", { ascending: false }),
      supabase.from("salaries").select("*, teachers(full_name, teacher_code, subject)").order("created_at", { ascending: false }),
    ]);
    setStudents(s.data ?? []); setClasses(c.data ?? []); setTeachers(t.data ?? []);
    setFees(f.data ?? []); setSalaries(sl.data ?? []);
  };
  useEffect(() => { load(); }, []);

  const collected = fees.reduce((a, f) => a + Number(f.paid_amount || 0), 0);
  const pending = fees.reduce((a, f) => a + Math.max(0, Number(f.amount) - Number(f.paid_amount || 0)), 0);
  const salaryPaid = salaries.filter(s => s.status === "paid").reduce((a, s) => a + Number(s.amount), 0);

  const classMap = useMemo(() => Object.fromEntries(classes.map(c => [c.id, `${c.name} - ${c.section}`])), [classes]);

  const filteredFees = fees.filter(f => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      f.students?.full_name?.toLowerCase().includes(q) ||
      f.students?.student_code?.toLowerCase().includes(q) ||
      f.month?.toLowerCase().includes(q) ||
      f.status?.toLowerCase().includes(q)
    );
  });

  const addOrUpdateFee = async () => {
    if (!feeForm.student_id || !feeForm.amount) return toast.error("Student and amount required");
    const amt = Number(feeForm.amount);
    const newPaid = Number(feeForm.paid_amount || 0);

    // Look for existing record for this student + month
    const { data: existing } = await supabase.from("fees").select("*")
      .eq("student_id", feeForm.student_id).eq("month", feeForm.month).maybeSingle();

    if (existing) {
      // Add the new payment to existing paid amount; use the larger of the two amounts
      const totalAmount = Math.max(Number(existing.amount), amt);
      const totalPaid = Number(existing.paid_amount) + newPaid;
      const status = computeStatus(totalAmount, totalPaid);
      const { error } = await supabase.from("fees").update({
        amount: totalAmount, paid_amount: totalPaid, status,
        paid_date: status === "paid" ? new Date().toISOString().slice(0, 10) : existing.paid_date,
      }).eq("id", existing.id);
      if (error) return toast.error(error.message);
      toast.success("Existing record updated with new payment");
    } else {
      const status = computeStatus(amt, newPaid);
      const { error } = await supabase.from("fees").insert({
        student_id: feeForm.student_id, amount: amt, paid_amount: newPaid, status, month: feeForm.month,
        paid_date: status === "paid" ? new Date().toISOString().slice(0, 10) : null,
      });
      if (error) return toast.error(error.message);
      toast.success("Fee recorded");
    }
    setFeeForm({ ...feeForm, student_id: "", amount: "", paid_amount: "" });
    load();
  };

  const openEditFee = (f: any) => {
    setEditFee(f);
    setEditForm({ amount: String(f.amount), paid_amount: String(f.paid_amount), month: f.month });
  };

  const saveEditFee = async () => {
    if (!editFee) return;
    const amt = Number(editForm.amount); const paid = Number(editForm.paid_amount);
    if (paid < 0 || amt < 0) return toast.error("Amounts cannot be negative");
    const status = computeStatus(amt, paid);
    const { error } = await supabase.from("fees").update({
      amount: amt, paid_amount: paid, status, month: editForm.month,
      paid_date: status === "paid" ? new Date().toISOString().slice(0, 10) : null,
    }).eq("id", editFee.id);
    if (error) return toast.error(error.message);
    toast.success("Fee record updated"); setEditFee(null); load();
  };

  const delFee = async (id: string) => {
    if (!confirm("Delete this fee record?")) return;
    const { error } = await supabase.from("fees").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); load(); }
  };

  const addSalary = async () => {
    if (!salForm.teacher_id || !salForm.amount) return toast.error("Teacher and amount required");
    const { error } = await supabase.from("salaries").insert({
      teacher_id: salForm.teacher_id, amount: Number(salForm.amount), month: salForm.month, status: "unpaid",
    });
    if (error) toast.error(error.message);
    else { toast.success("Salary recorded"); setSalForm({ ...salForm, teacher_id: "", amount: "" }); load(); }
  };

  const togglePaid = async (id: string, current: string) => {
    const newStatus = current === "paid" ? "unpaid" : "paid";
    const { error } = await supabase.from("salaries").update({
      status: newStatus, paid_date: newStatus === "paid" ? new Date().toISOString().slice(0, 10) : null,
    }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Updated"); load(); }
  };

  return (
    <DashboardShell title="Finance">
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Fees Collected" value={`$${collected.toLocaleString()}`} icon={TrendingUp} gradient="success" />
        <StatCard label="Pending Fees" value={`$${pending.toLocaleString()}`} icon={TrendingDown} gradient="warning" />
        <StatCard label="Salaries Paid" value={`$${salaryPaid.toLocaleString()}`} icon={Wallet} gradient="primary" />
      </div>

      <Tabs defaultValue="fees" className="mt-6">
        <TabsList><TabsTrigger value="fees">Student Fees</TabsTrigger><TabsTrigger value="sal">Teacher Salaries</TabsTrigger></TabsList>

        <TabsContent value="fees" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Record / Update Fee Payment</CardTitle></CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-5">
                <div><Label>Student</Label>
                  <Select value={feeForm.student_id} onValueChange={v => setFeeForm({ ...feeForm, student_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{students.map(s => <SelectItem key={s.id} value={s.id}>{s.full_name} ({s.student_code})</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Month</Label><Input value={feeForm.month} onChange={e => setFeeForm({ ...feeForm, month: e.target.value })} /></div>
                <div><Label>Total Fee</Label><Input type="number" value={feeForm.amount} onChange={e => setFeeForm({ ...feeForm, amount: e.target.value })} /></div>
                <div><Label>Payment</Label><Input type="number" value={feeForm.paid_amount} onChange={e => setFeeForm({ ...feeForm, paid_amount: e.target.value })} /></div>
                <div className="flex items-end"><Button onClick={addOrUpdateFee} className="bg-gradient-primary w-full"><Plus className="mr-2 h-4 w-4" />Record</Button></div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">If a record exists for this student/month, the payment is added to it instead of creating a duplicate.</p>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle className="text-base">Fee Records</CardTitle>
              <div className="relative w-72 max-w-full">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="pl-8" placeholder="Search student, month, status…" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead>Month</TableHead>
                      <TableHead>Total</TableHead><TableHead>Paid</TableHead><TableHead>Balance</TableHead>
                      <TableHead>Status</TableHead><TableHead>Payment Date</TableHead><TableHead>Updated</TableHead><TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredFees.map(f => {
                      const balance = Number(f.amount) - Number(f.paid_amount || 0);
                      return (
                        <TableRow key={f.id}>
                          <TableCell className="font-medium">{f.students?.full_name}</TableCell>
                          <TableCell className="text-muted-foreground">{f.students?.class_id ? classMap[f.students.class_id] ?? "—" : "—"}</TableCell>
                          <TableCell>{f.month}</TableCell>
                          <TableCell>${Number(f.amount).toLocaleString()}</TableCell>
                          <TableCell className="text-success font-medium">${Number(f.paid_amount).toLocaleString()}</TableCell>
                          <TableCell className={balance > 0 ? "text-destructive font-medium" : ""}>${balance.toLocaleString()}</TableCell>
                          <TableCell><Badge className={statusColor[f.status] ?? ""}>{f.status}</Badge></TableCell>
                          <TableCell className="text-xs">{f.paid_date ? new Date(f.paid_date).toLocaleDateString() : <span className="text-muted-foreground">—</span>}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{f.updated_at ? new Date(f.updated_at).toLocaleDateString() : "—"}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" onClick={() => openEditFee(f)}><Pencil className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => delFee(f.id)} className="text-destructive">Delete</Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {filteredFees.length === 0 && <TableRow><TableCell colSpan={10} className="py-10 text-center text-muted-foreground">No fee records.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sal" className="space-y-4">
          <Card className="shadow-card">
            <CardHeader><CardTitle className="text-base">Record Salary</CardTitle></CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-4">
                <div><Label>Teacher</Label>
                  <Select value={salForm.teacher_id} onValueChange={v => {
                    const t = teachers.find(x => x.id === v);
                    setSalForm({ ...salForm, teacher_id: v, amount: t?.salary?.toString() ?? "" });
                  }}>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>{teachers.map(t => <SelectItem key={t.id} value={t.id}>{t.full_name} ({t.teacher_code})</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Month</Label><Input value={salForm.month} onChange={e => setSalForm({ ...salForm, month: e.target.value })} /></div>
                <div><Label>Amount</Label><Input type="number" value={salForm.amount} onChange={e => setSalForm({ ...salForm, amount: e.target.value })} /></div>
                <div className="flex items-end"><Button onClick={addSalary} className="bg-gradient-primary w-full"><Plus className="mr-2 h-4 w-4" />Record</Button></div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base">Salary Records</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Input placeholder="Search teacher…" className="w-44" value={salTeacherQ} onChange={e => setSalTeacherQ(e.target.value)} />
                <Input placeholder="Search month…" className="w-40" value={salMonthQ} onChange={e => setSalMonthQ(e.target.value)} />
                <select className="h-9 rounded-md border bg-background px-2 text-sm" value={salStatus} onChange={e => setSalStatus(e.target.value)}>
                  <option value="all">All statuses</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="partial">Partial</option>
                  <option value="unpaid">Unpaid</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Teacher</TableHead><TableHead>Subject</TableHead><TableHead>Month</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead>Payment Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {salaries.filter(s => {
                    const tq = salTeacherQ.trim().toLowerCase();
                    const mq = salMonthQ.trim().toLowerCase();
                    if (tq && !s.teachers?.full_name?.toLowerCase().includes(tq)) return false;
                    if (mq && !s.month?.toLowerCase().includes(mq)) return false;
                    if (salStatus !== "all" && s.status !== salStatus) return false;
                    return true;
                  }).map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.teachers?.full_name}</TableCell>
                      <TableCell className="text-muted-foreground">{s.teachers?.subject ?? "—"}</TableCell>
                      <TableCell>{s.month}</TableCell>
                      <TableCell>${Number(s.amount).toLocaleString()}</TableCell>
                      <TableCell><Badge className={statusColor[s.status] ?? (s.status === "paid" ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground")}>{s.status}</Badge></TableCell>
                      <TableCell className="text-xs">{s.paid_date ? new Date(s.paid_date).toLocaleDateString() : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell><Button size="sm" variant="outline" onClick={() => togglePaid(s.id, s.status)}>Mark {s.status === "paid" ? "Unpaid" : "Paid"}</Button></TableCell>
                    </TableRow>
                  ))}
                  {salaries.length === 0 && <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No salary records.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!editFee} onOpenChange={v => !v && setEditFee(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Fee Record</DialogTitle></DialogHeader>
          {editFee && (
            <div className="grid gap-3">
              <div className="text-sm text-muted-foreground">{editFee.students?.full_name} ({editFee.students?.student_code})</div>
              <div><Label>Month</Label><Input value={editForm.month} onChange={e => setEditForm({ ...editForm, month: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Total Fee</Label><Input type="number" value={editForm.amount} onChange={e => setEditForm({ ...editForm, amount: e.target.value })} /></div>
                <div><Label>Paid Amount</Label><Input type="number" value={editForm.paid_amount} onChange={e => setEditForm({ ...editForm, paid_amount: e.target.value })} /></div>
              </div>
              <div className="rounded-md bg-muted/40 p-3 text-sm flex justify-between">
                <span>Balance:</span>
                <strong className={Number(editForm.amount) - Number(editForm.paid_amount) > 0 ? "text-destructive" : "text-success"}>
                  ${(Number(editForm.amount || 0) - Number(editForm.paid_amount || 0)).toLocaleString()}
                </strong>
              </div>
              <div className="rounded-md bg-muted/40 p-3 text-sm flex justify-between">
                <span>New status:</span>
                <Badge className={statusColor[computeStatus(Number(editForm.amount || 0), Number(editForm.paid_amount || 0))]}>
                  {computeStatus(Number(editForm.amount || 0), Number(editForm.paid_amount || 0))}
                </Badge>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditFee(null)}>Cancel</Button>
            <Button onClick={saveEditFee} className="bg-gradient-primary">Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
