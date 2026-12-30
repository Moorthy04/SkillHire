import clsx from "clsx";

export function passwordScore(password) {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(4, Math.max(1, score - (password.length < 8 ? 1 : 0)));
}

const LABELS = ["", "Weak", "Fair", "Good", "Strong"];
const COLORS = ["", "bg-danger", "bg-warning", "bg-accent", "bg-success"];

export function PasswordStrength({ password }) {
  const score = passwordScore(password);
  if (!password) return null;
  return (
    <div className="mt-2 px-1" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={clsx(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              i <= score ? COLORS[score] : "bg-fill-2",
            )}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[12px] text-ink-2">
        {LABELS[score]} password{score < 3 && " — try 12+ characters with a mix of letters, numbers and symbols"}
      </p>
    </div>
  );
}
