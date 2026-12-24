"use client";

import { useId } from "react";
import { sheetStyles as sheet } from "@/components/sheet/Sheet";

/** "Event | Special date" at the top of a new item's sheet. */
export default function KindSwitch({ value, onChange }: { value: "event" | "special"; onChange: () => void }) {
  const id = useId();
  return (
    <div className={sheet.field}>
      <span className="visually-hidden" id={id}>
        What are you adding?
      </span>
      <div className={sheet.segmented} role="radiogroup" aria-labelledby={id}>
        <button
          type="button"
          role="radio"
          aria-checked={value === "event"}
          className={sheet.segment}
          onClick={() => value !== "event" && onChange()}
        >
          Event
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={value === "special"}
          className={sheet.segment}
          onClick={() => value !== "special" && onChange()}
        >
          Special date
        </button>
      </div>
    </div>
  );
}
