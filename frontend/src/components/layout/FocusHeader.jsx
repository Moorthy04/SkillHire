import { ButtonLink } from "@/components/ui";

import { LogoMark } from "./Logo";

/**
 * The quiet header for focused, full-screen tasks (a test, a live session): the logo, what this screen is,
 * and one way out. No app navigation, so nothing competes with the task.
 */
export function FocusHeader({ icon, label, exitTo, exitLabel = "Exit" }) {
  return (
    <header className="glass sticky top-0 z-10 flex h-16 items-center gap-3 px-4 shadow-[0_1px_0_var(--hairline)] sm:px-6">
      <LogoMark size={34} />
      <span className="text-[15px] font-semibold tracking-[-0.015em] max-sm:hidden">SkillHire</span>
      <span className="h-4 w-px bg-hairline max-sm:hidden" />
      <span className="flex items-center gap-1.5 text-[14px] text-ink-2 [&>svg]:size-4">
        {icon}
        {label}
      </span>
      {exitTo && (
        <ButtonLink to={exitTo} variant="ghost" size="sm" className="ml-auto">
          {exitLabel}
        </ButtonLink>
      )}
    </header>
  );
}
