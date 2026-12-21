"use client";

import { formatLongDay, melbourneNow, splitTime } from "@/lib/dates";
import { WHO_KEYS, WHO_LABEL } from "@/lib/people";
import { useMinute } from "@/lib/useClock";
import styles from "./AppShell.module.css";

export default function Header({ title, themeButton }: { title: string; themeButton: React.ReactNode }) {
  const minute = useMinute();
  const now = minute === null ? null : melbourneNow(new Date(minute));
  const clock = now ? splitTime(`${now.hour}:${now.minute}`) : null;

  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        <div className={styles.eyebrow}>{title}</div>
        <h1 className={styles.date}>{now ? formatLongDay(now.key) : "\u00a0"}</h1>
      </div>

      <ul className={styles.legend} aria-label="Colour key">
        {WHO_KEYS.map((key) => (
          <li key={key} data-who={key} className={styles.legendChip}>
            <span className={styles.dot} aria-hidden="true" />
            {WHO_LABEL[key]}
          </li>
        ))}
      </ul>

      <div className={styles.clockWrap}>
        <div className={styles.clock} aria-live="off">
          {clock ? (
            <>
              {clock.time}
              <span className={styles.period}> {clock.period}</span>
            </>
          ) : (
            <span className={styles.clockPlaceholder}>
              12:00<span className={styles.period}> pm</span>
            </span>
          )}
        </div>
        {themeButton}
      </div>
    </header>
  );
}
