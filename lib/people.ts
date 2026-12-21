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

/**
 * Each person's dot colour as a hex value, for places CSS can't reach (the
 * widget summary). Keep in step with the --{key}-dot tokens in globals.css.
 */
export const WHO_COLOUR: Record<WhoKey, string> = {
  tom: "#3E9E4F",
  laura: "#E04A6A",
  zoe: "#E8B10C",
  tom_laura: "#0891B2",
  tom_zoe: "#8B5CC9",
  laura_zoe: "#EE7A2F",
  family: "#2F6FD6",
};

export function isWhoKey(value: unknown): value is WhoKey {
  return typeof value === "string" && (WHO_KEYS as readonly string[]).includes(value);
}
