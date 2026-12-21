import { Suspense } from "react";
import ShoppingSkeleton from "@/components/shopping/ShoppingSkeleton";
import ShoppingView from "@/components/shopping/ShoppingView";
import { fetchQuickOptions, fetchShoppingItems, type QuickOption, type ShoppingItem } from "@/lib/shopping";
import { describeLoadError, requireHousehold } from "@/lib/supabase/server";

export default function ShoppingPage() {
  return (
    <Suspense fallback={<ShoppingSkeleton />}>
      <ShoppingData />
    </Suspense>
  );
}

/** Loads the list on the server so it paints filled in. */
async function ShoppingData() {
  const supabase = await requireHousehold();
  const [itemsResult, optionsResult] = await Promise.allSettled([
    fetchShoppingItems(supabase),
    fetchQuickOptions(supabase),
  ]);

  let items: ShoppingItem[] = [];
  let error: string | null = null;
  if (itemsResult.status === "fulfilled") items = itemsResult.value;
  else error = describeLoadError(itemsResult.reason, "shopping_items");

  // Until migration 0003 has run, the screen falls back to the default chips.
  const options: QuickOption[] | null = optionsResult.status === "fulfilled" ? optionsResult.value : null;

  return <ShoppingView initialItems={items} initialOptions={options} initialError={error} />;
}
