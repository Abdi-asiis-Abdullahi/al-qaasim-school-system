import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { DashboardShell } from "@/components/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/classes")({
  component: () => <RoleGuard allow={["admin"]}><Page /></RoleGuard>,
});

function Page() {
  const [list, setList] = useState<{ id: string; name: string; section: string }[]>([]);
  const [name, setName] = useState("");
  const [section, setSection] = useState("A");

  const load = async () => {
    const { data } = await supabase.from("classes").select("*").order("name");
    setList(data ?? []);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!name) return toast.error("Name required");
    const { error } = await supabase.from("classes").insert({ name, section });
    if (error) toast.error(error.message);
    else { toast.success("Class added"); setName(""); setSection("A"); load(); }
  };

  const del = async (id: string) => {
    const { error } = await supabase.from("classes").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); load(); }
  };

  return (
    <DashboardShell title="Classes">
      <Card className="shadow-card">
        <CardHeader><CardTitle className="text-base">Add Class</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-[1fr_120px_auto]">
            <div><Label>Class Name</Label><Input placeholder="e.g. Grade 10" value={name} onChange={e => setName(e.target.value)} /></div>
            <div><Label>Section</Label><Input value={section} onChange={e => setSection(e.target.value)} /></div>
            <div className="flex items-end"><Button onClick={add} className="bg-gradient-primary"><Plus className="mr-2 h-4 w-4" />Add</Button></div>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6 shadow-card">
        <CardHeader><CardTitle className="text-base">All Classes</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Section</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {list.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell><Badge>{c.section}</Badge></TableCell>
                  <TableCell><Button variant="ghost" size="icon" onClick={() => del(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
                </TableRow>
              ))}
              {list.length === 0 && <TableRow><TableCell colSpan={3} className="py-10 text-center text-muted-foreground">No classes yet.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardShell>
  );
}
