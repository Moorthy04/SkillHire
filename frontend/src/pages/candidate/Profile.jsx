import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Clock, GraduationCap, Mail, MapPin, Pencil, Phone, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EducationList, ExperienceList, LINKS } from "@/components/candidate/ProfileSections";
import { useTitle } from "@/components/domain";
import {
  AvatarPicker,
  Blank,
  errorsFrom,
  FactList,
  FormSheet,
  ProfileSection,
  shortUrl,
} from "@/components/profile";
import {
  Button,
  Card,
  Checkbox,
  EmptyState,
  FileDrop,
  IconButton,
  Input,
  PageSpinner,
  ProgressRing,
  Select,
  TagInput,
  Textarea,
} from "@/components/ui";
import { api, errorMessage, toFormData } from "@/lib/api";
import { byRecency, isPresent, parseMonth } from "@/lib/format";

const SKILL_SUGGESTIONS = [
  "Python", "JavaScript", "TypeScript", "React", "Node.js", "Django", "Java", "Spring Boot", "C++", "C", "Go",
  "SQL", "PostgreSQL", "MongoDB", "AWS", "Docker", "Kubernetes", "Git", "HTML", "CSS", "Tailwind CSS",
  "Machine Learning", "Data Structures", "Algorithms", "Figma", "Flutter", "Kotlin", "Swift", "Linux", "REST APIs",
];

/* What a recruiter expects to see, most important first. Mirrors CandidateProfile.completion on the server. */
const CHECKS = [
  { label: "Upload your résumé", sheet: "resume", done: (p) => !!p.resume },
  { label: "Add your skills", sheet: "skills", done: (p) => p.skills.length > 0 },
  { label: "Add a headline", sheet: "basics", done: (p) => !!p.headline },
  { label: "Add your education", sheet: "education", done: (p) => p.education.length > 0 },
  { label: "Link GitHub, LinkedIn or a portfolio", sheet: "basics", done: (p) => LINKS.some((l) => p[l.key]) },
  { label: "Add your city", sheet: "basics", done: (p) => !!p.location },
  { label: "Add a phone number", sheet: "basics", done: (p) => !!p.user.phone },
];

function years(count) {
  const n = Number(count);
  return `${n % 1 ? n.toFixed(1) : n} ${n === 1 ? "year" : "years"}`;
}

export default function CandidateProfilePage() {
  useTitle("Profile");
  const query = useQuery({ queryKey: ["candidate", "profile"], queryFn: () => api.get("/profile/") });
  // `stamp` remounts a sheet each time it opens, so it starts from the saved profile; on close it stays put
  // long enough to animate out.
  const [sheet, setSheet] = useState({ kind: null, index: -1, stamp: 0 });

  if (query.isPending) return <PageSpinner />;
  if (query.isError) {
    return (
      <EmptyState
        title="Your profile didn't load."
        body="Check your connection and try again."
        action={<Button onClick={() => query.refetch()}>Try again</Button>}
      />
    );
  }
  const profile = query.data;

  const open = (kind, index = -1) => {
    if (kind === "resume") {
      document.getElementById("resume")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSheet((s) => ({ kind, index, stamp: s.stamp + 1 }));
  };
  const close = () => setSheet((s) => ({ ...s, kind: null }));
  const sheetProps = (kind) => ({ key: `${kind}-${sheet.stamp}`, open: sheet.kind === kind, profile, onClose: close });

  return (
    <div className="pt-2 pb-16">
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <IdentityCard profile={profile} onEdit={open} />

        <div className="space-y-6">
          {profile.completion < 100 && <Strength profile={profile} onFix={open} />}

          <ProfileSection
            title="About"
            action={
              <IconButton label="Edit about" size="sm" onClick={() => open("about")} className="-mr-1.5">
                <Pencil className="size-4" />
              </IconButton>
            }
          >
            {profile.about ? (
              <p className="text-[16px] leading-[1.6] text-pretty whitespace-pre-line">{profile.about}</p>
            ) : (
              <Blank onClick={() => open("about")} action="Write a few lines">
                What you do, what you're great at and what you're looking for next.
              </Blank>
            )}
          </ProfileSection>

          <ProfileSection title="Experience" action={<AddButton onClick={() => open("experience")}>Add role</AddButton>}>
            {profile.experience.length ? (
              <ExperienceList items={profile.experience} onEdit={(i) => open("experience", i)} />
            ) : (
              <Blank onClick={() => open("experience")} action="Add a role">
                Internships, part-time work and freelance projects all count.
              </Blank>
            )}
          </ProfileSection>

          <ProfileSection
            title="Education"
            action={<AddButton onClick={() => open("education")}>Add education</AddButton>}
          >
            {profile.education.length ? (
              <EducationList items={profile.education} onEdit={(i) => open("education", i)} />
            ) : (
              <Blank onClick={() => open("education")} action="Add education">
                Your college or school, the degree and when you finished.
              </Blank>
            )}
          </ProfileSection>

          <ResumeSection profile={profile} />
        </div>
      </div>

      <BasicsSheet {...sheetProps("basics")} />
      <AboutSheet {...sheetProps("about")} />
      <SkillsSheet {...sheetProps("skills")} />
      <ExperienceSheet {...sheetProps("experience")} index={sheet.index} />
      <EducationSheet {...sheetProps("education")} index={sheet.index} />
    </div>
  );
}

/* ------------------------------------------------------------------ identity card */

/** The card on the left, like a LeetCode profile: who you are, the facts, your links and skills. */
function IdentityCard({ profile, onEdit }) {
  const qc = useQueryClient();
  const person = profile.user;
  const current = byRecency(profile.experience).find((e) => isPresent(e.end) && e.company);
  const school = byRecency(profile.education)[0];
  const facts = [
    profile.location && { icon: MapPin, text: profile.location },
    current && { icon: BriefcaseBusiness, text: `${current.title} at ${current.company}` },
    school?.school && { icon: GraduationCap, text: school.school },
    Number(profile.experience_years) > 0 && { icon: Clock, text: `${years(profile.experience_years)} of experience` },
    { icon: Mail, text: person.email },
    person.phone && { icon: Phone, text: person.phone },
  ].filter(Boolean);
  const links = LINKS.filter((l) => profile[l.key]);

  return (
    <Card className="@container p-6 sm:p-7 xl:sticky xl:top-24">
      <div className="flex flex-col gap-6 @xl:flex-row @xl:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <AvatarPicker
            person={person}
            onSaved={() => qc.invalidateQueries({ queryKey: ["candidate", "profile"] })}
          />
          <div className="min-w-0">
            <h1 className="text-[24px] leading-[1.15] font-bold tracking-[-0.025em] text-balance">
              {person.full_name}
            </h1>
            {profile.headline ? (
              <p className="mt-1 line-clamp-3 text-[14px] leading-[1.4] text-pretty text-ink-2">{profile.headline}</p>
            ) : (
              <button
                type="button"
                onClick={() => onEdit("basics")}
                className="mt-1 text-[14px] font-medium text-accent hover:underline"
              >
                Add a headline
              </button>
            )}
          </div>
        </div>
        <Button variant="secondary" className="w-full @xl:w-auto" onClick={() => onEdit("basics")}>
          Edit profile
        </Button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 border-t border-hairline pt-6 @xl:grid-cols-2 @xl:gap-x-10">
        <FactList items={facts} />
        {links.length > 0 && (
          <FactList
            items={links.map(({ key, label, icon }) => ({ icon, label, text: shortUrl(profile[key]), href: profile[key] }))}
            className="border-t border-hairline pt-6 @xl:border-t-0 @xl:pt-0"
          />
        )}
      </div>

      <div className="mt-6 border-t border-hairline pt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Skills</h2>
          <IconButton label="Edit skills" size="sm" onClick={() => onEdit("skills")} className="-mr-1.5">
            <Pencil className="size-4" />
          </IconButton>
        </div>
        {profile.skills.length ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {profile.skills.map((s) => (
              <span key={s} className="rounded-full bg-fill px-3 py-1 text-[13px]">
                {s}
              </span>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onEdit("skills")}
            className="mt-1 text-[14px] font-medium text-accent hover:underline"
          >
            Add your skills
          </button>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ right column */

function Strength({ profile, onFix }) {
  const missing = CHECKS.filter((c) => !c.done(profile));
  return (
    <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
      <ProgressRing value={profile.completion} size={72} stroke={6}>
        <span className="text-[15px]">{profile.completion}%</span>
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <h2 className="text-title-3">Finish your profile.</h2>
        <p className="mt-0.5 text-[15px] text-ink-2">Recruiters see it with every application you send.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {missing.slice(0, 4).map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => onFix(c.sheet)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-[13px] font-medium whitespace-nowrap text-accent transition-[filter] hover:brightness-95 focus-ring"
            >
              <Plus className="size-3.5" strokeWidth={2.5} />
              {c.label}
            </button>
          ))}
          {missing.length > 4 && (
            <span className="inline-flex h-8 items-center px-1 text-[13px] text-ink-3">and {missing.length - 4} more</span>
          )}
        </div>
      </div>
    </Card>
  );
}

function AddButton({ onClick, children }) {
  return (
    <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={onClick}>
      {children}
    </Button>
  );
}

function ResumeSection({ profile }) {
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: (file) => api.patch("/profile/", toFormData({ resume: file })),
    onSuccess: (saved) => {
      qc.setQueryData(["candidate", "profile"], saved);
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Résumé uploaded");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <ProfileSection title="Résumé" className="scroll-mt-24">
      <div id="resume">
        <FileDrop
          label="Upload your résumé"
          hint="PDF, DOC or DOCX · up to 10 MB"
          accept=".pdf,.doc,.docx"
          existing={profile.resume}
          onFile={(f) => f && upload.mutate(f)}
        />
        <p className="mt-3 px-1 text-[13px] text-ink-3">
          {upload.isPending ? "Uploading…" : "Sent with every application, so keep it current."}
        </p>
      </div>
    </ProfileSection>
  );
}

/* ------------------------------------------------------------------ sheets */

/** Saves part of the profile, then closes the sheet. */
function useSaveProfile(onDone) {
  const qc = useQueryClient();
  const [errors, setErrors] = useState({});
  const mutation = useMutation({
    mutationFn: (payload) => api.patch("/profile/", payload),
    onSuccess: (saved) => {
      qc.setQueryData(["candidate", "profile"], saved);
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["jobs"] });
      toast.success("Saved");
      onDone();
    },
    onError: (e) => {
      setErrors(errorsFrom(e));
      toast.error(errorMessage(e));
    },
  });
  const clear = (key) => setErrors(({ [key]: _, ...rest }) => rest);
  return { save: mutation.mutate, saving: mutation.isPending, errors, setErrors, clear };
}

function BasicsSheet({ open, profile, onClose }) {
  const [draft, setDraft] = useState(() => ({
    first_name: profile.user.first_name,
    last_name: profile.user.last_name,
    headline: profile.headline,
    location: profile.location,
    phone: profile.user.phone,
    experience_years: String(Number(profile.experience_years)),
    github_url: profile.github_url,
    linkedin_url: profile.linkedin_url,
    portfolio_url: profile.portfolio_url,
  }));
  const { save, saving, errors, clear } = useSaveProfile(onClose);
  const field = (key) => ({
    value: draft[key],
    error: errors[key],
    onChange: (e) => {
      setDraft((d) => ({ ...d, [key]: e.target.value }));
      clear(key);
    },
  });
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Edit profile"
      saving={saving}
      onSave={() => save({ ...draft, experience_years: draft.experience_years || "0" })}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input label="First name" required autoComplete="given-name" {...field("first_name")} />
        <Input label="Last name" autoComplete="family-name" {...field("last_name")} />
        <Input
          label="Headline"
          maxLength={160}
          hint="One line about you, like “Backend engineer who loves calm systems”"
          containerClassName="sm:col-span-2"
          {...field("headline")}
        />
        <Input label="City" autoComplete="address-level2" {...field("location")} />
        <Input label="Phone" type="tel" autoComplete="tel" {...field("phone")} />
        <Input label="Years of experience" type="number" min={0} step={0.5} {...field("experience_years")} />
      </div>
      <h3 className="mt-8 mb-4 text-headline">Links</h3>
      <div className="space-y-4">
        {LINKS.map(({ key, label }) => (
          <Input key={key} label={label} type="url" inputMode="url" {...field(key)} />
        ))}
      </div>
    </FormSheet>
  );
}

function AboutSheet({ open, profile, onClose }) {
  const [about, setAbout] = useState(profile.about);
  const { save, saving, errors } = useSaveProfile(onClose);
  return (
    <FormSheet open={open} onClose={onClose} title="About" saving={saving} onSave={() => save({ about })}>
      <Textarea
        label="About you"
        value={about}
        error={errors.about}
        onChange={(e) => setAbout(e.target.value)}
        minRows={7}
        hint="What you do, what you're great at and what you're looking for next."
      />
    </FormSheet>
  );
}

function SkillsSheet({ open, profile, onClose }) {
  const [skills, setSkills] = useState(profile.skills);
  const { save, saving, errors } = useSaveProfile(onClose);
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Skills"
      description="The ones you'd be happy to be tested on."
      saving={saving}
      onSave={() => save({ skills })}
    >
      <TagInput
        label="Skills"
        value={skills}
        onChange={setSkills}
        suggestions={SKILL_SUGGESTIONS}
        error={errors.skills}
        hint="Press Return after each one"
      />
    </FormSheet>
  );
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
].map((label, i) => ({ value: i + 1, label }));

function yearOptions(latest) {
  const out = [];
  for (let y = latest; y >= 1970; y -= 1) out.push({ value: y, label: String(y) });
  return out;
}

/** Month and year as "2024-06", or just "2024" when no month is picked. */
function MonthYear({ label, value, onChange, error, latest = new Date().getFullYear() }) {
  const p = parseMonth(value) ?? { year: null, month: null };
  const emit = (year, month) => onChange(month ? `${year}-${String(month).padStart(2, "0")}` : String(year));
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3">
        <Select
          label={`${label} month`}
          value={p.month}
          options={MONTHS}
          onChange={(m) => emit(p.year ?? new Date().getFullYear(), m)}
        />
        <Select label={`${label} year`} value={p.year} options={yearOptions(latest)} onChange={(y) => emit(y, p.month)} />
      </div>
      {error && <p className="mt-1.5 px-4 text-[12px] text-danger">{error}</p>}
    </fieldset>
  );
}

function order(value) {
  const p = parseMonth(value);
  return p ? p.year * 12 + (p.month ?? 1) : null;
}

function ExperienceSheet({ open, profile, index, onClose }) {
  const item = index >= 0 ? profile.experience[index] : null;
  const [draft, setDraft] = useState(() => ({
    company: item?.company ?? "",
    title: item?.title ?? "",
    start: item?.start ?? "",
    end: item && !isPresent(item.end) ? item.end : "",
    current: item ? isPresent(item.end) : false,
    summary: item?.summary ?? "",
  }));
  const { save, saving, errors, setErrors, clear } = useSaveProfile(onClose);
  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    clear(key);
  };

  const submit = () => {
    const problems = {};
    if (!draft.company.trim()) problems.company = "Add the company.";
    if (!draft.title.trim()) problems.title = "Add your title.";
    if (!parseMonth(draft.start)) problems.start = "Pick when you started.";
    if (!draft.current && !parseMonth(draft.end)) problems.end = "Pick when you left, or tick that you work here now.";
    else if (!draft.current && order(draft.end) < order(draft.start)) problems.end = "This is before you started.";
    if (Object.keys(problems).length) return setErrors(problems);
    const role = {
      company: draft.company.trim(),
      title: draft.title.trim(),
      start: draft.start,
      end: draft.current ? "Present" : draft.end,
      summary: draft.summary.trim(),
    };
    const list = item ? profile.experience.map((e, i) => (i === index ? role : e)) : [...profile.experience, role];
    save({ experience: byRecency(list) });
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={item ? "Edit role" : "Add a role"}
      saving={saving}
      onSave={submit}
      extra={
        item && (
          <Button
            variant="danger-soft"
            disabled={saving}
            onClick={() => save({ experience: profile.experience.filter((_, i) => i !== index) })}
          >
            Remove
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <Input
          label="Title"
          value={draft.title}
          error={errors.title}
          onChange={(e) => set("title", e.target.value)}
          autoComplete="organization-title"
        />
        <Input
          label="Company"
          value={draft.company}
          error={errors.company}
          onChange={(e) => set("company", e.target.value)}
          autoComplete="organization"
        />
        <MonthYear label="Start" value={draft.start} error={errors.start} onChange={(v) => set("start", v)} />
        <Checkbox checked={draft.current} onChange={(v) => set("current", v)} label="I work here now" className="px-1" />
        {!draft.current && (
          <MonthYear label="End" value={draft.end} error={errors.end} onChange={(v) => set("end", v)} />
        )}
        <Textarea
          label="What you did"
          value={draft.summary}
          onChange={(e) => set("summary", e.target.value)}
          minRows={3}
          hint="What you owned and what changed because of you."
        />
      </div>
    </FormSheet>
  );
}

function EducationSheet({ open, profile, index, onClose }) {
  const item = index >= 0 ? profile.education[index] : null;
  const latest = new Date().getFullYear();
  const [draft, setDraft] = useState(() => ({
    school: item?.school ?? "",
    degree: item?.degree ?? "",
    start: parseMonth(item?.start)?.year ?? null,
    end: parseMonth(item?.end)?.year ?? null,
    score: item?.score ?? "",
  }));
  const { save, saving, errors, setErrors, clear } = useSaveProfile(onClose);
  const set = (key, value) => {
    setDraft((d) => ({ ...d, [key]: value }));
    clear(key);
  };

  const submit = () => {
    const problems = {};
    if (!draft.school.trim()) problems.school = "Add the college or school.";
    if (draft.start && draft.end && draft.end < draft.start) problems.end = "This is before you started.";
    if (Object.keys(problems).length) return setErrors(problems);
    const entry = {
      school: draft.school.trim(),
      degree: draft.degree.trim(),
      start: draft.start ? String(draft.start) : "",
      end: draft.end ? String(draft.end) : "",
      score: draft.score.trim(),
    };
    const list = item ? profile.education.map((e, i) => (i === index ? entry : e)) : [...profile.education, entry];
    save({ education: byRecency(list) });
  };

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={item ? "Edit education" : "Add education"}
      saving={saving}
      onSave={submit}
      extra={
        item && (
          <Button
            variant="danger-soft"
            disabled={saving}
            onClick={() => save({ education: profile.education.filter((_, i) => i !== index) })}
          >
            Remove
          </Button>
        )
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="College or school"
          value={draft.school}
          error={errors.school}
          onChange={(e) => set("school", e.target.value)}
          containerClassName="sm:col-span-2"
        />
        <Input
          label="Degree"
          value={draft.degree}
          onChange={(e) => set("degree", e.target.value)}
          hint="Like B.E. Computer Science"
          containerClassName="sm:col-span-2"
        />
        <Select label="Start year" value={draft.start} options={yearOptions(latest)} onChange={(v) => set("start", v)} />
        <Select
          label="End year"
          value={draft.end}
          options={yearOptions(latest + 6)}
          onChange={(v) => set("end", v)}
          error={errors.end}
          hint="Or when you expect to finish"
        />
        <Input
          label="Grade"
          value={draft.score}
          onChange={(e) => set("score", e.target.value)}
          hint="CGPA or percentage"
        />
      </div>
    </FormSheet>
  );
}
