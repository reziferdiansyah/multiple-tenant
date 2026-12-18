import { Badge } from "@/components/ui/feedback";
import type { CustomerStatus, ProjectStatus, QuotationDisplayStatus } from "@/lib/types";
import { CUSTOMER_STATUS, PROJECT_STATUS, QUOTATION_STATUS } from "./api";

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";

const customerTone: Record<CustomerStatus, Tone> = { lead: "neutral", prospect: "brand", customer: "success", inactive: "neutral" };
const quotationTone: Record<QuotationDisplayStatus, Tone> = { draft: "neutral", sent: "brand", expired: "warning", approved: "success", rejected: "danger" };
const projectTone: Record<ProjectStatus, Tone> = { draft: "neutral", approved: "brand", in_progress: "warning", on_hold: "neutral", completed: "success", cancelled: "danger" };

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return <Badge tone={customerTone[status]}>{CUSTOMER_STATUS[status].label}</Badge>;
}

export function QuotationStatusBadge({ status }: { status: QuotationDisplayStatus }) {
  return <Badge tone={quotationTone[status]}>{QUOTATION_STATUS[status]}</Badge>;
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge tone={projectTone[status]}>{PROJECT_STATUS[status]}</Badge>;
}
