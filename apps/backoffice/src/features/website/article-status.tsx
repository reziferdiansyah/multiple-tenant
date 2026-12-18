import { Badge } from "@/components/ui/feedback";
import type { ArticleDisplayStatus } from "@/lib/types";

export function ArticleStatusBadge({ status }: { status: ArticleDisplayStatus }) {
  if (status === "published") return <Badge tone="success">Tayang</Badge>;
  if (status === "scheduled") return <Badge tone="warning">Terjadwal</Badge>;
  return <Badge>Draf</Badge>;
}
