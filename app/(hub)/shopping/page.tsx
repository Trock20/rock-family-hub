import { Suspense } from "react";
import ShoppingSkeleton from "@/components/shopping/ShoppingSkeleton";
import ShoppingView from "@/components/shopping/ShoppingView";
import { fetchShoppingItems, type ShoppingItem } from "@/lib/shopping";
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
  let items: ShoppingItem[] = [];
  let error: string | null = null;
  try {
    items = await fetchShoppingItems(supabase);
  } catch (e) {
    error = describeLoadError(e, "shopping_items");
  }
  return <ShoppingView initialItems={items} initialError={error} />;
}
