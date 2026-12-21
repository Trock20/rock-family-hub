import { Suspense } from "react";
import ChoresSkeleton from "@/components/chores/ChoresSkeleton";
import ChoresView from "@/components/chores/ChoresView";
import { fetchChoreBoard, type Chore, type ChoreCompletion } from "@/lib/chores";
import { todayKey } from "@/lib/dates";
import { describeLoadError, requireHousehold } from "@/lib/supabase/server";

export default function ChoresPage() {
  return (
    <Suspense fallback={<ChoresSkeleton />}>
      <ChoresData />
    </Suspense>
  );
}

/** Loads the chores and their recent ticks on the server so the lists paint filled in. */
async function ChoresData() {
  const supabase = await requireHousehold();
  const today = todayKey();
  let chores: Chore[] = [];
  let completions: ChoreCompletion[] = [];
  let error: string | null = null;
  try {
    ({ chores, completions } = await fetchChoreBoard(supabase, today));
  } catch (e) {
    error = describeLoadError(e, "chores");
  }
  return (
    <ChoresView initialToday={today} initialChores={chores} initialCompletions={completions} initialError={error} />
  );
}
