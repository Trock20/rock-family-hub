"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import AlertsBar from "@/components/alerts/AlertsBar";
import {
  BillsIcon,
  ChoresIcon,
  HomeIcon,
  MealsIcon,
  MonthIcon,
  MoonIcon,
  ShoppingIcon,
  SunIcon,
  TodayIcon,
  WeekIcon,
} from "@/components/icons";
import { SECTIONS, sectionForPath, type SectionKey } from "@/lib/sections";
import { useTheme } from "@/lib/useTheme";
import Header from "./Header";
import IdleReturn from "./IdleReturn";
import NightDim from "./NightDim";
import styles from "./AppShell.module.css";

const ICONS: Record<SectionKey, ComponentType<{ size?: number }>> = {
  month: MonthIcon,
  today: TodayIcon,
  week: WeekIcon,
  shopping: ShoppingIcon,
  meals: MealsIcon,
  chores: ChoresIcon,
  bills: BillsIcon,
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const active = sectionForPath(pathname);
  const { theme, toggle } = useTheme();
  const themeLabel = theme === "dark" ? "Light" : "Dark";
  const ThemeIcon = theme === "dark" ? SunIcon : MoonIcon;

  return (
    <div className={styles.shell}>
      <IdleReturn />
      <NightDim />
      <nav className={styles.rail} aria-label="Sections">
        <Link href="/" className={styles.logo} aria-label="Rock Family Hub: Month">
          <span className={styles.logoMark}>
            <HomeIcon size={24} />
          </span>
        </Link>
        {SECTIONS.map((s) => {
          const Icon = ICONS[s.key];
          const current = active?.key === s.key;
          return (
            <Link
              key={s.key}
              href={s.href}
              className={styles.railItem}
              aria-current={current ? "page" : undefined}
            >
              <Icon size={24} />
              {s.label}
            </Link>
          );
        })}
        <div className={styles.spacer} />
        <button type="button" className={styles.themeButton} onClick={toggle}>
          <ThemeIcon size={22} />
          {themeLabel}
        </button>
      </nav>

      <main className={styles.main}>
        <Header
          title={active?.title ?? ""}
          themeButton={
            <button
              type="button"
              className={styles.themeButtonCompact}
              onClick={toggle}
              aria-label={`Switch to ${themeLabel.toLowerCase()} mode`}
            >
              <ThemeIcon size={20} />
            </button>
          }
        />
        <AlertsBar />
        <div className={styles.content}>{children}</div>
      </main>

      <nav className={styles.tabbar} aria-label="Sections">
        {SECTIONS.map((s) => {
          const Icon = ICONS[s.key];
          const current = active?.key === s.key;
          return (
            <Link
              key={s.key}
              href={s.href}
              className={styles.tab}
              aria-current={current ? "page" : undefined}
            >
              <Icon size={22} />
              <span className={styles.tabLabel}>{s.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
