import { createFileRoute } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";
import { StudentProfilePage } from "./admin.students.$id";

export const Route = createFileRoute("/students/$studentId")({
  component: () => {
    const { studentId } = Route.useParams();
    return (
      <RoleGuard allow={["admin", "teacher"]}>
        <StudentProfilePage studentId={studentId} />
      </RoleGuard>
    );
  },
});
