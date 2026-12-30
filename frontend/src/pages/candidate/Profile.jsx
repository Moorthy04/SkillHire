import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { SectionTitle } from "@/components/candidate/shared";
import { useTitle } from "@/components/domain";
import {
  Button,
  Card,
  FileDrop,
  IconButton,
  Input,
  PageHeader,
  PageSpinner,
  ProgressRing,
  TagInput,
  Textarea,
} from "@/components/ui";
import { api, ApiError, errorMessage, toFormData } from "@/lib/api";

const SKILL_SUGGESTIONS = [
  "Python",
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "Django",
  "Java",
  "Spring Boot",
  "C++",
  "C",
  "Go",
  "SQL",
  "PostgreSQL",
  "MongoDB",
  "AWS",
  "Docker",
  "Kubernetes",
  "Git",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Machine Learning",
  "Data Structures",
  "Algorithms",
  "Figma",
  "Flutter",
  "Kotlin",
  "Swift",
  "Linux",
  "REST APIs",
];

function toDraft(p) {
  return {
    first_name: p.user.first_name,
    last_name: p.user.last_name,
    phone: p.user.phone,
    headline: p.headline,
    location: p.location,
    about: p.about,
    skills: p.skills,
    experience_years: String(Number(p.experience_years)),
    github_url: p.github_url,
    linkedin_url: p.linkedin_url,
    portfolio_url: p.portfolio_url,
    education: p.education ?? [],
    experience: p.experience ?? [],
  };
}

function toPayload(d) {
  return {
    first_name: d.first_name,
    last_name: d.last_name,
    phone: d.phone,
    headline: d.headline,
    location: d.location,
    about: d.about,
    skills: d.skills,
    experience_years: d.experience_years || "0",
    github_url: d.github_url,
    linkedin_url: d.linkedin_url,
    portfolio_url: d.portfolio_url,
    education: d.education.filter((e) => e.school || e.degree),
    experience: d.experience.filter((e) => e.company || e.title),
  };
}

function errorsFrom(e) {
  if (!(e instanceof ApiError)) return {};
  return Object.fromEntries(
    Object.entries(e.errors).flatMap(([k, v]) =>
      Array.isArray(v) ? [[k, String(v[0])]] : typeof v === "string" ? [[k, v]] : [],
    ),
  );
}

export default function CandidateProfilePage() {
  useTitle("Profile");
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["candidate", "profile"], queryFn: () => api.get("/profile/") });
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState({});
  const original = useMemo(() => (query.data ? JSON.stringify(toDraft(query.data)) : ""), [query.data]);

  useEffect(() => {
    if (query.data) setDraft(toDraft(query.data));
  }, [query.data]);

  const dirty = !!draft && JSON.stringify(draft) !== original;
  const set = (key, value) => {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  const onSaved = (profile) => {
    qc.setQueryData(["candidate", "profile"], profile);
    qc.invalidateQueries({ queryKey: ["me"] });
    qc.invalidateQueries({ queryKey: ["jobs"] });
  };

  const save = useMutation({
    mutationFn: () => api.patch("/profile/", toPayload(draft)),
    onSuccess: (profile) => {
      onSaved(profile);
      toast.success("Profile saved");
    },
    onError: (e) => {
      setErrors(errorsFrom(e));
      toast.error(errorMessage(e));
    },
  });

  const upload = useMutation({
    mutationFn: (file) => api.patch("/profile/", toFormData({ resume: file })),
    onSuccess: (profile) => {
      onSaved(profile);
      toast.success("Résumé uploaded");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (query.isPending || !draft || !query.data) return <PageSpinner />;
  const profile = query.data;

  const updateItem = (key, index, patch) =>
    set(
      key,
      draft[key].map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  const removeItem = (key, index) =>
    set(
      key,
      draft[key].filter((_, i) => i !== index),
    );

  return (
    <div className="pb-24">
      <PageHeader
        title="Your profile"
        subtitle="This is what recruiters see when you apply. A complete profile gets noticed."
        actions={
          <div className="flex items-center gap-3">
            <ProgressRing value={profile.completion}>{profile.completion}%</ProgressRing>
            <span className="text-[13px] text-ink-2">complete</span>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-8">
            <SectionTitle title="About you" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="First name"
                value={draft.first_name}
                error={errors.first_name}
                onChange={(e) => set("first_name", e.target.value)}
                required
              />
              <Input
                label="Last name"
                value={draft.last_name}
                error={errors.last_name}
                onChange={(e) => set("last_name", e.target.value)}
              />
              <Input
                label="Phone"
                type="tel"
                value={draft.phone}
                error={errors.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
              <Input
                label="Location"
                value={draft.location}
                error={errors.location}
                onChange={(e) => set("location", e.target.value)}
                hint="City, State"
              />
              <Input
                containerClassName="sm:col-span-2"
                label="Headline"
                value={draft.headline}
                error={errors.headline}
                onChange={(e) => set("headline", e.target.value)}
                maxLength={160}
                hint="e.g. Final-year CSE student who loves backend systems"
              />
              <Textarea
                containerClassName="sm:col-span-2"
                label="About"
                value={draft.about}
                error={errors.about}
                onChange={(e) => set("about", e.target.value)}
                minRows={4}
              />
            </div>
          </Card>

          <Card className="p-6 sm:p-8">
            <SectionTitle title="Skills & experience" />
            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
              <TagInput
                label="Skills"
                value={draft.skills}
                onChange={(s) => set("skills", s)}
                suggestions={SKILL_SUGGESTIONS}
                error={errors.skills}
                hint="Press Enter after each skill"
              />
              <Input
                label="Years of experience"
                type="number"
                min={0}
                step={0.5}
                value={draft.experience_years}
                error={errors.experience_years}
                onChange={(e) => set("experience_years", e.target.value)}
              />
            </div>

            <div className="mt-8 flex items-center justify-between">
              <h3 className="text-headline">Work experience</h3>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="size-3.5" />}
                onClick={() =>
                  set("experience", [...draft.experience, { company: "", title: "", start: "", end: "", summary: "" }])
                }
              >
                Add role
              </Button>
            </div>
            <AnimatePresence initial={false}>
              {draft.experience.map((item, i) => (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 rounded-2xl border border-hairline p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        label="Company"
                        value={item.company}
                        onChange={(e) => updateItem("experience", i, { company: e.target.value })}
                      />
                      <Input
                        label="Title"
                        value={item.title}
                        onChange={(e) => updateItem("experience", i, { title: e.target.value })}
                      />
                      <Input
                        label="From"
                        type="month"
                        value={item.start}
                        onChange={(e) => updateItem("experience", i, { start: e.target.value })}
                      />
                      <Input
                        label="To"
                        type="month"
                        value={item.end}
                        hint="Leave empty if current"
                        onChange={(e) => updateItem("experience", i, { end: e.target.value })}
                      />
                      <Textarea
                        containerClassName="sm:col-span-2"
                        label="What you did"
                        minRows={2}
                        value={item.summary ?? ""}
                        onChange={(e) => updateItem("experience", i, { summary: e.target.value })}
                      />
                    </div>
                    <div className="mt-2 flex justify-end">
                      <IconButton label="Remove role" size="sm" onClick={() => removeItem("experience", i)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {!draft.experience.length && (
              <p className="mt-3 text-[14px] text-ink-2">No roles yet. Internships count too.</p>
            )}

            <div className="mt-8 flex items-center justify-between">
              <h3 className="text-headline">Education</h3>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="size-3.5" />}
                onClick={() =>
                  set("education", [...draft.education, { school: "", degree: "", start: "", end: "", score: "" }])
                }
              >
                Add education
              </Button>
            </div>
            <AnimatePresence initial={false}>
              {draft.education.map((item, i) => (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 rounded-2xl border border-hairline p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        label="School or college"
                        value={item.school}
                        onChange={(e) => updateItem("education", i, { school: e.target.value })}
                      />
                      <Input
                        label="Degree"
                        value={item.degree}
                        onChange={(e) => updateItem("education", i, { degree: e.target.value })}
                      />
                      <Input
                        label="From"
                        type="month"
                        value={item.start}
                        onChange={(e) => updateItem("education", i, { start: e.target.value })}
                      />
                      <Input
                        label="To"
                        type="month"
                        value={item.end}
                        onChange={(e) => updateItem("education", i, { end: e.target.value })}
                      />
                      <Input
                        label="Score"
                        value={item.score ?? ""}
                        hint="CGPA or percentage"
                        onChange={(e) => updateItem("education", i, { score: e.target.value })}
                      />
                    </div>
                    <div className="mt-2 flex justify-end">
                      <IconButton label="Remove education" size="sm" onClick={() => removeItem("education", i)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </Card>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <SectionTitle title="Résumé" subtitle="Attached to every application." />
            <FileDrop
              label="Upload your résumé"
              hint="PDF preferred · up to 10 MB"
              accept=".pdf,.doc,.docx"
              existing={profile.resume}
              onFile={(f) => f && upload.mutate(f)}
            />
            {upload.isPending && <p className="mt-2 text-[13px] text-ink-2">Uploading…</p>}
          </Card>
          <Card className="p-6">
            <SectionTitle title="Links" />
            <div className="space-y-4">
              <Input
                label="GitHub"
                type="url"
                value={draft.github_url}
                error={errors.github_url}
                onChange={(e) => set("github_url", e.target.value)}
              />
              <Input
                label="LinkedIn"
                type="url"
                value={draft.linkedin_url}
                error={errors.linkedin_url}
                onChange={(e) => set("linkedin_url", e.target.value)}
              />
              <Input
                label="Portfolio"
                type="url"
                value={draft.portfolio_url}
                error={errors.portfolio_url}
                onChange={(e) => set("portfolio_url", e.target.value)}
              />
            </div>
          </Card>
        </aside>
      </div>

      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 34 }}
            className="glass fixed inset-x-4 bottom-6 z-30 mx-auto flex max-w-xl items-center justify-between gap-4 rounded-full border border-hairline py-2 pl-6 pr-2 shadow-float lg:left-64"
          >
            <span className="text-[14px] font-medium">You have unsaved changes</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDraft(toDraft(profile))}>
                Discard
              </Button>
              <Button size="sm" loading={save.isPending} onClick={() => save.mutate()}>
                Save changes
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
