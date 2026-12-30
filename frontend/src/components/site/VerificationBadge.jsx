import { Badge } from "@/components/ui";

const MAP = {
  pending: { label: "Pending", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

export function VerificationBadge({ status }) {
  const s = MAP[status] ?? MAP.pending;
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}
