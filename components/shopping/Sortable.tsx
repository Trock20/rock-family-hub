"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useId } from "react";
import { CloseIcon, GripIcon } from "@/components/icons";
import type { QuickOption } from "@/lib/shopping";
import styles from "./ShoppingView.module.css";

/**
 * Drag-to-reorder for a list of ids (touch, mouse, or keyboard: Space to pick
 * up, arrows to move, Space to drop). Calls onMove(activeId, overId) on drop.
 */
export function SortableArea({
  ids,
  strategy,
  modifiers,
  onMove,
  children,
}: {
  ids: string[];
  strategy: SortingStrategy;
  modifiers?: Modifier[];
  onMove: (activeId: string, overId: string) => void;
  children: React.ReactNode;
}) {
  // A stable id keeps dnd-kit's screen-reader text identical on server and client.
  const id = useId();
  const sensors = useSensors(
    // A small movement before a drag starts, so taps (ticks, ×) still work.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onMove(String(active.id), String(over.id));
  };
  return (
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} modifiers={modifiers} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={strategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** A shopping-list row you can drag by its ≡ handle. */
export function SortableRow({
  id,
  name,
  flash,
  children,
}: {
  id: string;
  name: string;
  /** "a"/"b" replays the highlight animation on each new flash. */
  flash?: "a" | "b";
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <li
      ref={setNodeRef}
      className={styles.row}
      data-flash={flash}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {children}
      <button
        type="button"
        ref={setActivatorNodeRef}
        className={styles.grip}
        aria-label={`Move ${name}`}
        {...attributes}
        {...listeners}
      >
        <GripIcon size={20} />
      </button>
    </li>
  );
}

/** A quick-add chip in Edit mode: drag it to reorder, tap × to remove it. */
export function SortableChip({ option, onRemove }: { option: QuickOption; onRemove: (option: QuickOption) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: option.id });
  return (
    <span
      ref={setNodeRef}
      className={styles.chip}
      data-edit
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={`${option.name}: drag to move`}
    >
      <GripIcon size={14} />
      {option.name}
      <button
        type="button"
        className={styles.chipRemove}
        // Don't let a tap on × start a drag.
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={() => onRemove(option)}
        aria-label={`Remove ${option.name} from quick add`}
      >
        <CloseIcon size={14} />
      </button>
    </span>
  );
}
