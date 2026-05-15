import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, ClipboardCheck, FileBarChart,
  Wallet, Bell, LogOut, School, CalendarCheck, BookMarked, User as UserIcon
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { useAuth, AppRole } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

type Item = { title: string; url: string; icon: typeof LayoutDashboard };

const menuByRole: Record<AppRole, Item[]> = {
  admin: [
    { title: "Dashboard", url: "/admin/dashboard", icon: LayoutDashboard },
    { title: "Students", url: "/admin/students", icon: GraduationCap },
    { title: "Teachers", url: "/admin/teachers", icon: Users },
    { title: "Classes", url: "/admin/classes", icon: BookOpen },
    { title: "Exams", url: "/admin/exams", icon: BookMarked },
    { title: "Finance", url: "/admin/finance", icon: Wallet },
    { title: "Reports", url: "/admin/reports", icon: FileBarChart },
  ],
  teacher: [
    { title: "Dashboard", url: "/teacher/dashboard", icon: LayoutDashboard },
    { title: "Attendance", url: "/teacher/attendance", icon: ClipboardCheck },
    { title: "Exams", url: "/teacher/exams", icon: BookMarked },
    { title: "Marks", url: "/teacher/marks", icon: FileBarChart },
    { title: "Students", url: "/teacher/students", icon: GraduationCap },
  ],
  student: [
    { title: "Dashboard", url: "/student/dashboard", icon: LayoutDashboard },
    { title: "Attendance", url: "/student/attendance", icon: CalendarCheck },
    { title: "Exams", url: "/student/exams", icon: BookMarked },
    { title: "Results", url: "/student/results", icon: FileBarChart },
    { title: "Profile", url: "/student/profile", icon: UserIcon },
  ],
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { role, user, signOut } = useAuth();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const items = role ? menuByRole[role] : [];

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-3 px-2 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-cyan shadow-glow">
            <School className="h-5 w-5 text-primary-foreground" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-sm font-bold text-sidebar-foreground">Al-Qaasim</span>
              <span className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60">
                {role} Panel · SMS
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = pathname === item.url;
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={active}>
                      <Link to={item.url} className="flex items-center gap-3">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground">
            {user?.email?.[0]?.toUpperCase() ?? "U"}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="truncate text-xs font-medium text-sidebar-foreground">
                {user?.email}
              </div>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={signOut}
            className="h-8 w-8 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
