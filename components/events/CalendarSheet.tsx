"use client";

import type { DateKey } from "@/lib/dates";
import type { EventInput } from "@/lib/events";
import type { SpecialInput } from "@/lib/specialDates";
import EventSheet, { type SheetTarget } from "./EventSheet";
import SpecialDateSheet, { type SpecialTarget } from "./SpecialDateSheet";

/** What a calendar screen's editing sheet is showing. */
export type CalendarSheetTarget = SheetTarget | SpecialTarget;

/**
 * The event sheet or the special-date sheet, with the "Event | Special date"
 * switch between them when adding something new.
 */
export default function CalendarSheet({
  target,
  today,
  onChange,
  onSaveEvent,
  onDeleteEvent,
  onSaveSpecial,
  onDeleteSpecial,
}: {
  target: CalendarSheetTarget;
  today: DateKey;
  onChange: (target: CalendarSheetTarget | null) => void;
  onSaveEvent: (input: EventInput, id?: string) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onSaveSpecial: (input: SpecialInput, id?: string) => Promise<void>;
  onDeleteSpecial: (id: string) => Promise<void>;
}) {
  const close = () => onChange(null);

  if (target.mode === "new" || target.mode === "edit") {
    return (
      <EventSheet
        key={target.mode === "edit" ? target.event.id : `new-${target.date}`}
        target={target}
        today={today}
        onClose={close}
        onSave={onSaveEvent}
        onDelete={onDeleteEvent}
        onSwitchToSpecial={target.mode === "new" ? () => onChange({ mode: "special-new", date: target.date }) : undefined}
      />
    );
  }
  return (
    <SpecialDateSheet
      key={target.mode === "special-edit" ? target.special.id : `special-new-${target.date}`}
      target={target}
      today={today}
      onClose={close}
      onSave={onSaveSpecial}
      onDelete={onDeleteSpecial}
      onSwitchToEvent={target.mode === "special-new" ? () => onChange({ mode: "new", date: target.date }) : undefined}
    />
  );
}
