// types/status.ts
// Status itself, the list of statuses and their labels are in @animulog/shared; this is the frontend's colours for them.
// The values are defined once, in GlobalStyle.ts. Watching and watched match the sidebar's group colours for the same buckets.
import type { Status } from "@animulog/shared";

export const STATUS_COLORS: Record<Status, string> = {
	unsorted: "var(--color-status-unsorted)",
	backlog: "var(--color-status-backlog)",
	watching: "var(--color-status-watching)",
	on_hold: "var(--color-status-on-hold)",
	watched: "var(--color-status-watched)",
	dropped: "var(--color-status-dropped)",
};
