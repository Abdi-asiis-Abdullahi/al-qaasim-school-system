import { useAuth } from "@/contexts/AuthContext";
import { Sparkles } from "lucide-react";

export function WelcomeBanner() {
  const { fullName, user, role } = useAuth();
  const name = fullName?.trim() || user?.email?.split("@")[0] || "there";
  const roleLabel = role ? role.charAt(0).toUpperCase() + role.slice(1) : "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-hero p-5 text-primary-foreground shadow-elegant sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-primary-glow/30 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-primary-foreground/70">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Al-Qaasim School
          </p>
          <h2 className="mt-1 text-xl font-semibold sm:text-2xl">
            {greeting}, {name} 👋
          </h2>
          <p className="mt-1 text-sm text-primary-foreground/75">
            Welcome back to your {roleLabel} portal.
          </p>
        </div>
        {role && (
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-primary-foreground/90 backdrop-blur">
            {roleLabel}
          </span>
        )}
      </div>
    </div>
  );
}
