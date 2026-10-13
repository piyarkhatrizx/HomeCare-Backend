/** The fixed status color palette. Names are stored in the database; do not rename them. */
export const STATUS_COLORS = ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red", "teal"] as const;
export type StatusColor = (typeof STATUS_COLORS)[number];

export function isStatusColor(value: unknown): value is StatusColor {
  return typeof value === "string" && (STATUS_COLORS as readonly string[]).includes(value);
}

/** CSS variable names for a tag, defined in styles/tokens.css. */
export const tagVars = (color: StatusColor) => ({ bg: `var(--tag-${color}-bg)`, fg: `var(--tag-${color}-fg)` });
