/** Calendar files (.ics) that Apple Calendar, Google Calendar and Outlook all open. */

function stamp(value) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escape(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
}

/** Download one event, with a reminder 15 minutes before it starts. */
export function downloadEvent({ uid, title, start, minutes, description = "", url = "" }) {
  const end = new Date(new Date(start).getTime() + minutes * 60_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SkillHire//Interviews//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}@skillhire`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(title)}`,
    description && `DESCRIPTION:${escape(description)}`,
    url && `URL:${url}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${title.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "event"}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** The calendar event for a booked interview or live round. */
export function sessionEvent(application, round) {
  const { session } = round;
  const join = `${window.location.origin}/session/${session.id}`;
  return {
    uid: `session-${session.id}`,
    title: `${round.title} · ${application.job.company.name}`,
    start: session.scheduled_at,
    minutes: session.duration_minutes,
    description: [
      application.job.title,
      session.interviewer && `With ${session.interviewer}`,
      `Join on SkillHire: ${join}`,
    ]
      .filter(Boolean)
      .join("\n"),
    url: join,
  };
}
