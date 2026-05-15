import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatDistanceToNow } from "date-fns";

interface Notification {
  id: string;
  title: string;
  body: string | null;
  type: string | null;
  read: boolean;
  created_at: string;
  user_id: string | null;
  link: string | null;
}

function defaultLinkFor(n: Notification, role: string | null): string {
  if (n.link) return n.link;
  const t = (n.type ?? "").toLowerCase();
  const r = role ?? "student";
  if (t === "exam") return r === "admin" ? "/admin/exams" : r === "teacher" ? "/teacher/exams" : "/student/exams";
  if (t === "mark" || t === "result") return r === "student" ? "/student/exams" : r === "teacher" ? "/teacher/marks" : "/admin/exams";
  if (t === "attendance") return r === "student" ? "/student/attendance" : r === "teacher" ? "/teacher/attendance" : "/admin/dashboard";
  if (t === "finance" || t === "fee") return r === "admin" ? "/admin/finance" : "/student/dashboard";
  return r === "admin" ? "/admin/dashboard" : r === "teacher" ? "/teacher/dashboard" : "/student/dashboard";
}

export function NotificationBell() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .order("created_at", { ascending: false })
      .limit(30);
    setItems((data ?? []) as Notification[]);
  };

  useEffect(() => {
    load();
    if (!user) return;
    const ch = supabase
      .channel("notifications-bell")
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const unread = items.filter((n) => !n.read && n.user_id === user?.id).length;
  const unreadAll = items.filter((n) => !n.read).length;

  const markAllRead = async () => {
    if (!user) return;
    const ids = items.filter((n) => !n.read && n.user_id === user.id).map((n) => n.id);
    if (ids.length === 0) return;
    await supabase.from("notifications").update({ read: true }).in("id", ids);
    load();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {unreadAll > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
              {unreadAll > 9 ? "9+" : unreadAll}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={markAllRead}>
              <CheckCheck className="mr-1 h-3.5 w-3.5" /> Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="h-80">
          {items.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">No notifications yet.</div>
          ) : (
            <ul className="divide-y">
              {items.map((n) => (
                <li
                  key={n.id}
                  className={`cursor-pointer p-3 text-sm transition hover:bg-muted/60 ${!n.read ? "bg-primary/5" : ""}`}
                  onClick={async () => {
                    if (!n.read && n.user_id === user?.id) {
                      await supabase.from("notifications").update({ read: true }).eq("id", n.id);
                    }
                    setOpen(false);
                    const to = defaultLinkFor(n, role);
                    navigate({ to });
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{n.title}</p>
                    {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />}
                  </div>
                  {n.body && <p className="mt-1 text-xs text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
