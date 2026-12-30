/* Shared by the pipeline board and the dashboard's mini boards, so a round wears the same colour in both. */

/* Board columns take turns through these tints, so neighbouring rounds never share a colour. */
export const COLUMN_TONES = ["accent", "violet", "success", "warning", "danger"];

export const DOT = {
  neutral: "bg-ink-3",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  violet: "bg-violet",
};

/* Fizzy-style tints: each column carries its round's colour, faintly. */
export const SOFT = {
  neutral: "bg-fill/70",
  accent: "bg-accent-soft/60",
  success: "bg-success-soft/60",
  warning: "bg-warning-soft/60",
  danger: "bg-danger-soft/60",
  violet: "bg-violet-soft/60",
};

export const INK = {
  neutral: "text-ink-2",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  violet: "text-violet",
};
