"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./Sheet.module.css";

export { styles as sheetStyles };

type Props = {
  title: string;
  /** Something was changed: a backdrop tap then won't throw it away. */
  dirty: boolean;
  /** A save or delete is in flight: the sheet can't be closed. */
  busy: boolean;
  /** Show "Saving…" on the Save button. */
  saving?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
};

/**
 * A modal editing sheet: Cancel / title / Save along the top, the form below.
 * Centred on the iPad, a bottom sheet on phones. Esc or Cancel closes it; so
 * does tapping the dimmed backdrop, unless something has been changed.
 * Mark the field to start in with `data-autofocus`.
 */
export default function Sheet({ title, dirty, busy, saving, onClose, onSubmit, children }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Open as a modal (focus trap, Esc, inert page behind) and lock page scroll.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // showModal() focuses the first button (Cancel); start in the marked field instead.
    // (React's autoFocus runs before the dialog opens, so it gets overridden.)
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      // Leave the top layer properly before React removes the dialog, so the
      // page behind is never left inert (older Safari kept it blocked).
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !dirty && !busy) onClose();
      }}
    >
      <form
        className={styles.sheet}
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onSubmit();
        }}
        noValidate
      >
        <div className={styles.topBar}>
          <button type="button" className={styles.ghostButton} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <h2 id={titleId} className={styles.heading}>
            {title}
          </h2>
          <button type="submit" className={styles.saveButton} disabled={busy}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        <div className={styles.body}>{children}</div>
      </form>
    </dialog>
  );
}

/**
 * A delete button that asks for a second tap before it acts.
 * `onDelete` should throw to report a failure.
 */
export function DeleteButton({
  label,
  busy,
  onDelete,
}: {
  label: string;
  busy: boolean;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <button
      type="button"
      className={styles.deleteButton}
      data-confirm={confirm || undefined}
      onClick={() => (confirm ? onDelete() : setConfirm(true))}
      disabled={busy}
    >
      {confirm ? (busy ? "Deleting…" : "Tap again to delete") : label}
    </button>
  );
}
