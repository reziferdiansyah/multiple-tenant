import { Badge } from "@/components/ui/feedback";
import type { AdminTenant } from "@/lib/types";

export function TenantStatusBadge({ status }: { status: AdminTenant["status"] }) {
  return status === "active" ? <Badge tone="success">Aktif</Badge> : <Badge tone="danger">Dinonaktifkan</Badge>;
}
