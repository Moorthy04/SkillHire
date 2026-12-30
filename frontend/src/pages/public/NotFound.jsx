import { ArrowLeft, Compass } from "lucide-react";

import { useTitle } from "@/components/domain";
import { ButtonLink } from "@/components/ui";

export default function PublicNotFound() {
  useTitle("Page not found");
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-5 py-24 text-center">
      <div className="grid size-16 place-items-center rounded-2xl bg-fill text-ink-3">
        <Compass className="size-7" />
      </div>
      <p className="mt-8 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">404</p>
      <h1 className="mt-2 text-title-1">This page wandered off.</h1>
      <p className="mt-3 text-[17px] text-ink-2">
        The link may be old, or the page may have moved. Let's get you somewhere useful.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to="/" icon={<ArrowLeft className="size-4" />} variant="secondary">
          Home
        </ButtonLink>
        <ButtonLink to="/jobs">Browse jobs</ButtonLink>
      </div>
    </div>
  );
}
