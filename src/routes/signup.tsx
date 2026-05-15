import { createFileRoute, Navigate } from "@tanstack/react-router";

// Public signup is disabled — only admins create accounts.
export const Route = createFileRoute("/signup")({
  component: () => <Navigate to="/login" />,
});
