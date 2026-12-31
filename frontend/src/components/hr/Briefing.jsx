import { CalendarClock, Plus, Sparkles, UserPlus } from "lucide-react";

import { Greeting, NumberStrip, NumberStripSkeleton, Token } from "@/components/layout/Greeting";
import { Avatar, ButtonLink, Scribble } from "@/components/ui";
import { dayName, spell, timeOfDay } from "@/lib/format";

/* Things moving on their own: on the shelf, but not waiting on anyone. */
const QUIET = new Set(["test_running", "draft"]);

function when(at) {
  const day = dayName(at);
  const lead = day === "Today" || day === "Tomorrow" ? day.toLowerCase() : `on ${day}`;
  return `${lead} at ${timeOfDay(at)}`;
}

/** "Four things need you, three interviews are booked, and next up is ⟨Isha Menon⟩ tomorrow at 10:00 AM." */
function Sentence({ data }) {
  const waiting = data.attention.filter((a) => !QUIET.has(a.kind)).length;
  const sessions = data.schedule.filter((s) => s.kind === "session");
  const word = sessions.every((s) => s.round.round_type === "interview") ? "interview" : "session";
  const next = sessions[0];
  const running = data.attention.some((a) => a.kind === "test_running");

  const things = (
    <Token href="#needs" tone="bg-violet-soft">
      <Sparkles className="size-[0.72em] text-violet" />
      {waiting === 1 ? "One thing" : `${spell(waiting)} things`}
    </Token>
  );
  const booked = sessions.length > 0 && (
    <Token to="/hr/sessions" tone="bg-accent-soft">
      <CalendarClock className="size-[0.72em] text-accent" />
      {spell(sessions.length).toLowerCase()} {sessions.length === 1 ? word : `${word}s`}
    </Token>
  );
  const person = next && (
    <Token to={`/hr/applications/${next.application_id}`} tone="bg-fill">
      <Avatar name={next.person.name} src={next.person.avatar} size={22} className="-ml-[0.2em]" />
      {next.person.name}
    </Token>
  );

  if (waiting === 0 && !booked) {
    return (
      <>
        Nothing needs you right now
        {running ? (
          ", and a test is running."
        ) : (
          <>
            . Enjoy <Scribble>the quiet</Scribble>.
          </>
        )}
      </>
    );
  }
  if (waiting === 0) {
    return (
      <>
        Nothing needs you right now. You have {booked} booked{person && <>, and next up is {person} {when(next.at)}</>}.
      </>
    );
  }
  return (
    <>
      {things} {waiting === 1 ? "needs" : "need"} you
      {booked ? (
        <>
          , {booked} {sessions.length === 1 ? "is" : "are"} booked
          {person && (
            <>
              , and next up is {person} {when(next.at)}
            </>
          )}
          .
        </>
      ) : running ? (
        ", and a test is running."
      ) : (
        "."
      )}
    </>
  );
}

/** The top of the HR dashboard: the greeting, a sentence about the day and the two things you start from. */
export function Briefing({ name, data, loading }) {
  return (
    <Greeting
      name={name}
      loading={loading}
      sentence={data && <Sentence data={data} />}
      actions={
        <>
          <ButtonLink to="/hr/jobs/new" icon={<Plus className="size-4" />}>
            New job
          </ButtonLink>
          <ButtonLink to="/hr/team" variant="ghost" icon={<UserPlus className="size-4" />}>
            Invite your team
          </ButtonLink>
        </>
      }
    />
  );
}

/* ------------------------------------------------------------------ numbers */

const NUMBERS = [
  { key: "applicants", label: "Applicants", to: "/hr/candidates" },
  { key: "in_rounds", label: "In rounds", to: "/hr/candidates?status=in_progress" },
  { key: "final_review", label: "Final review", to: "/hr/candidates?status=final_review" },
  { key: "offers_sent", label: "Offers sent", to: "/hr/offers" },
  { key: "hired", label: "Hired", to: "/hr/offers" },
];

/** The numbers strip before its numbers arrive. */
export function NumbersSkeleton() {
  return <NumberStripSkeleton items={NUMBERS} />;
}

/** The company's hiring in five numbers, applications over the last two weeks under the first. */
export function Numbers({ data }) {
  return (
    <NumberStrip
      label="Hiring at a glance"
      items={NUMBERS.map((n) => ({ ...n, value: data[n.key] }))}
      series={data.series}
    />
  );
}
