import { Badge } from "@/components/ui/feedback";
import type { InvoiceDisplayStatus } from "@/lib/types";
import { INVOICE_STATUS } from "./api";

const tone: Record<InvoiceDisplayStatus, "neutral" | "brand" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  issued: "brand",
  overdue: "danger",
  partial: "warning",
  paid: "success",
  cancelled: "neutral",
};

export function InvoiceStatusBadge({ status }: { status: InvoiceDisplayStatus }) {
  return <Badge tone={tone[status]}>{INVOICE_STATUS[status]}</Badge>;
}
