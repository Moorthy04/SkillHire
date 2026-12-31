import clsx from "clsx";
import { Monitor, Moon, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { TintSwatches } from "@/components/layout/TintButton";
import { Menu } from "@/components/ui";
import { useTheme } from "@/lib/theme";

const CHOICES = [
  { value: "light", label: "Light", icon: <Sun /> },
  { value: "dark", label: "Dark", icon: <Moon /> },
  { value: "system", label: "Match system", icon: <Monitor /> },
];

/**
 * A sun or moon in the bar; it opens Light, Dark and Match system, with a tick on the current choice, and in
 * light mode the canvas colours as well.
 */
export function ThemeToggle({ className }) {
  const { preference, theme, setTheme } = useTheme();
  const Icon = theme === "dark" ? Moon : Sun;
  return (
    <Menu
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label="Appearance"
          title="Appearance"
          className={clsx(
            "relative grid size-10 place-items-center overflow-hidden rounded-full text-ink-2 transition-colors hover:bg-fill hover:text-ink focus-ring",
            className,
          )}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={theme}
              initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              className="grid"
            >
              <Icon className="size-[19px]" />
            </motion.span>
          </AnimatePresence>
        </button>
      )}
      items={[
        ...CHOICES.map((c) => ({ ...c, checked: preference === c.value, onClick: () => setTheme(c.value) })),
        ...(theme === "dark" ? [] : ["divider", { render: () => <TintSwatches /> }]),
      ]}
    />
  );
}
