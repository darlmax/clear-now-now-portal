/** "How did you hear about us?" choices, for marketing attribution. */
export const SOURCES = ["Instagram", "Facebook", "TikTok", "WhatsApp", "Google search", "Friend or family", "Car dealer", "Radio or TV", "Event or flyer", "Other"] as const;
export const cleanSource = (v: unknown) => (SOURCES as readonly string[]).find((s) => s === String(v ?? "")) ?? "";
