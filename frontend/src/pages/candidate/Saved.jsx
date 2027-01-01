import { useQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";

import { JobCard, useTitle } from "@/components/domain";
import { ButtonLink, Card, EmptyState, PageHeader, Scribble } from "@/components/ui";
import { api } from "@/lib/api";
import { SavedGrid } from "@/skeletons/candidate";

export default function CandidateSaved() {
  useTitle("Saved jobs");
  const query = useQuery({
    queryKey: ["jobs", "saved"],
    queryFn: () => api.get("/jobs/saved/?page_size=100"),
  });
  const jobs = query.data?.results ?? [];
  return (
    <div>
      <PageHeader title="Saved jobs" />
      {query.isPending ? (
        <SavedGrid />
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
            body={
              <>
                Tap the bookmark on any job to keep it here <Scribble>for later</Scribble>.
              </>
            }
            action={<ButtonLink to="/jobs">Browse jobs</ButtonLink>}
          />
        </Card>
      )}
    </div>
  );
}
