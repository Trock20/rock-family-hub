import { Suspense } from "react";
import BillsSkeleton from "@/components/bills/BillsSkeleton";
import BillsView from "@/components/bills/BillsView";
import { fetchBills, type Bill } from "@/lib/bills";
import { todayKey } from "@/lib/dates";
import { describeLoadError, requireHousehold } from "@/lib/supabase/server";

export default function BillsPage() {
  return (
    <Suspense fallback={<BillsSkeleton />}>
      <BillsData />
    </Suspense>
  );
}

/** Loads the bills on the server so the list paints filled in. */
async function BillsData() {
  const supabase = await requireHousehold();
  const today = todayKey();
  let bills: Bill[] = [];
  let error: string | null = null;
  try {
    bills = await fetchBills(supabase, today);
  } catch (e) {
    error = describeLoadError(e, "bills");
  }
  return <BillsView initialToday={today} initialBills={bills} initialError={error} />;
}
