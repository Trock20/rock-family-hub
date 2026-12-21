/** Household people and shared groups, in legend order (see SPEC.md). */
export const WHO_KEYS = ["tom", "laura", "zoe", "tom_laura", "tom_zoe", "laura_zoe", "family"] as const;

export type WhoKey = (typeof WHO_KEYS)[number];

export const WHO_LABEL: Record<WhoKey, string> = {
  tom: "Tom",
  laura: "Laura",
  zoe: "Zoe",
  tom_laura: "Tom + Laura",
  tom_zoe: "Tom + Zoe",
  laura_zoe: "Laura + Zoe",
  family: "Family",
};

export function isWhoKey(value: unknown): value is WhoKey {
  return typeof value === "string" && (WHO_KEYS as readonly string[]).includes(value);
}
