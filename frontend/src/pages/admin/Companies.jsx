import { useTitle } from "@/components/domain";
import { CompanyReview } from "@/components/site/CompanyReview";

export default function AdminCompanies() {
  useTitle("Companies");
  return <CompanyReview />;
}
