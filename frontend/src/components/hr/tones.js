/* Shared by the pipeline board and the dashboard's mini boards, so a round wears the same colour in both. */

/* Rounds take turns through these, so neighbouring rounds never share a colour. Red is kept out: on a board
   it reads as "rejected". Applied is grey and the decision column blue, as on the landing page. */
export const COLUMN_TONES = ["violet", "success", "warning", "pink", "teal"];

export const DOT = {
  neutral: "bg-ink-3",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  violet: "bg-violet",
  pink: "bg-pink",
  teal: "bg-teal",
};

/* Fizzy-style tints: each column carries its round's colour, faintly, over the glass behind it. */
export const SOFT = {
  neutral: "bg-fill",
  accent: "bg-accent-soft",
  success: "bg-success-soft/80",
  warning: "bg-warning-soft/80",
  danger: "bg-danger-soft/80",
  violet: "bg-violet-soft",
  pink: "bg-pink-soft",
  teal: "bg-teal-soft",
};

export const INK = {
  neutral: "text-ink-2",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  violet: "text-violet",
  pink: "text-pink",
  teal: "text-teal",
};
