import { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  gradient?: "primary" | "cyan" | "success" | "warning";
}

export function StatCard({ label, value, icon: Icon, hint, gradient = "primary" }: Props) {
  const grad = {
    primary: "bg-gradient-primary",
    cyan: "bg-gradient-cyan",
    success: "bg-gradient-success",
    warning: "bg-gradient-warning",
  }[gradient];

  return (
    <Card className="overflow-hidden border-border/50 shadow-card transition-all hover:shadow-elegant hover:-translate-y-0.5">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </p>
            <p className="text-3xl font-bold tracking-tight text-foreground">{value}</p>
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
          </div>
          <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl text-primary-foreground shadow-glow", grad)}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
