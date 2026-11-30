// types/status.ts
// Status itself, the list of statuses and their labels are in @animulog/shared; this is the frontend's colours for them.
import type { Status } from "@animulog/shared";

// watching/watched intentionally match GROUP_COLORS in types/groupType.ts (the sidebar's colors for those same buckets) so the two color systems agree.
export const STATUS_COLORS: Record<Status, string> = {
	unsorted: "#9ca3af",
	backlog: "#fbbf24",
	watching: "#378ADD",
	on_hold: "#c084fc",
	watched: "#5DCAA5",
	dropped: "#f87171",
};
