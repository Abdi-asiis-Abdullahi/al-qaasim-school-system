import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useState, FormEvent, useEffect } from "react";
import { useAuth, dashboardPathFor } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { School, Loader2, Mail, Lock, ShieldCheck, Users, GraduationCap } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({ component: LoginPage });

const TABS = [
  { value: "admin", label: "Admin", icon: ShieldCheck },
  { value: "teacher", label: "Teacher", icon: Users },
  { value: "student", label: "Student", icon: GraduationCap },
] as const;

function LoginPage() {
  const { user, role, signIn, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"admin" | "teacher" | "student">("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && user && role) navigate({ to: dashboardPathFor(role) });
  }, [user, role, authLoading, navigate]);

  if (!authLoading && user && role) return <Navigate to={dashboardPathFor(role)} />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);
    if (error) toast.error(error.message || "Sign in failed");
    else toast.success("Welcome to Al-Qaasim School");
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-hero p-4">
      {/* Animated background */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 animate-pulse rounded-full bg-primary-glow/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 animate-pulse rounded-full bg-accent/30 blur-3xl [animation-delay:1s]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,oklch(0.55_0.18_230/0.18),transparent_55%)]" />

      <div className="relative z-10 w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-cyan shadow-glow">
            <School className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-primary-foreground sm:text-3xl">
            Al-Qaasim School
          </h1>
          <p className="mt-1 text-sm text-primary-foreground/70">School Management System</p>
        </div>

        <div className="glass rounded-2xl p-6 shadow-elegant sm:p-7">
          <h2 className="text-lg font-semibold text-primary-foreground sm:text-xl">Sign in to your portal</h2>
          <p className="mt-1 text-sm text-primary-foreground/70">Choose your role and enter your credentials</p>

          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-5">
            <TabsList className="grid w-full grid-cols-3 bg-white/10">
              {TABS.map((t) => (
                <TabsTrigger
                  key={t.value}
                  value={t.value}
                  className="text-primary-foreground/80 data-[state=active]:bg-gradient-cyan data-[state=active]:text-primary-foreground"
                >
                  <t.icon className="mr-1.5 h-3.5 w-3.5" />
                  <span className="text-xs sm:text-sm">{t.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-primary-foreground/90">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-foreground/50" />
                <Input
                  id="email" type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`${tab}@alqaasim.edu`}
                  className="border-white/20 bg-white/10 pl-10 text-primary-foreground placeholder:text-primary-foreground/40 focus-visible:ring-accent"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-primary-foreground/90">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-foreground/50" />
                <Input
                  id="password" type="password" required value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="border-white/20 bg-white/10 pl-10 text-primary-foreground placeholder:text-primary-foreground/40 focus-visible:ring-accent"
                />
              </div>
            </div>

            <Button
              type="submit" disabled={submitting}
              className="w-full bg-gradient-cyan text-primary-foreground shadow-glow hover:opacity-95"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : `Sign in as ${TABS.find((t) => t.value === tab)?.label}`}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-primary-foreground/60">
            Teacher and student accounts are created by the school administrator.
          </p>
        </div>

        <p className="mt-4 text-center text-xs text-primary-foreground/50">
          © {new Date().getFullYear()} Al-Qaasim School. All rights reserved.
        </p>
      </div>
    </div>
  );
}
