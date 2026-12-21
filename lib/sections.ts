/** App sections, in rail order (SPEC.md). Month is home. */
export const SECTIONS = [
  { key: "month", href: "/", label: "Month", title: "Month" },
  { key: "today", href: "/today", label: "Today", title: "Today" },
  { key: "week", href: "/week", label: "Week", title: "This week" },
  { key: "shopping", href: "/shopping", label: "Shopping", title: "Shopping" },
  { key: "meals", href: "/meals", label: "Meals", title: "Meal plan" },
  { key: "chores", href: "/chores", label: "Chores", title: "Chores" },
  { key: "bills", href: "/bills", label: "Bills", title: "Bills" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];

export function sectionForPath(pathname: string) {
  return SECTIONS.find((s) => (s.href === "/" ? pathname === "/" : pathname.startsWith(s.href)));
}
