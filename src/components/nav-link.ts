import { cn } from '@/lib/utils';

export const NAV_LINK_BASE =
  'flex h-control-sm w-full items-center rounded-md px-2 text-sm transition-colors';
// Mirrors the shell active row (Sidebar/SettingsView): soft accent tint with
// an inset accent-mix hairline, so the shared helper matches if reused.
export const ACTIVE_CLASS =
  'bg-[var(--accent-subtle)] font-medium text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--accent)_30%,transparent)] hover:bg-[color-mix(in_oklab,var(--accent)_20%,transparent)]';
export const IDLE_CLASS = 'text-muted-foreground hover:bg-hover hover:text-foreground';

export function navLinkClass(isActive: boolean, hasGap: boolean = false): string {
  return cn(NAV_LINK_BASE, hasGap && 'gap-2', isActive ? ACTIVE_CLASS : IDLE_CLASS);
}
