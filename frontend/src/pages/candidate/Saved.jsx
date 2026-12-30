import { useQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";

import { JobCard, JobCardSkeleton, useTitle } from "@/components/domain";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";

export default function CandidateSaved() {
  useTitle("Saved jobs");
  const query = useQuery({
    queryKey: ["jobs", "saved"],
    queryFn: () => api.get("/jobs/saved/?page_size=100"),
  });
  const jobs = query.data?.results ?? [];
  return (
    <div>
      <PageHeader title="Saved jobs" subtitle="Roles you're keeping an eye on. Closed roles drop off automatically." />
      {query.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <JobCardSkeleton key={i} />
          ))}
        </div>
      ) : jobs.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<Bookmark className="size-6" />}
            title="Nothing saved yet"
            body="Tap the bookmark on any job to keep it here for later."
            action={<ButtonLink to="/jobs">Browse jobs</ButtonLink>}
          />
        </Card>
      )}
    </div>
  );
}
