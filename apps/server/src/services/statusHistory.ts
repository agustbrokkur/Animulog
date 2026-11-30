import type { Status } from "../models/animu.model.ts";
import type { Entry, EntryTimestamps } from "../models/entry.model.ts";
import type { EntryId } from "../models/ids.ts";

// Watch dates are filled in from status changes; the user never has to set them.
// Status and episode progress stay independent: nothing here reads or changes progress.

/** A status change reverted within this long counts as a mis-click and leaves the dates as they were. */
const UNDO_WINDOW_MS = 5 * 60 * 1000;

/** Statuses a watch can start from. On Hold → Watching is a resume, and Watched → Watching is a rewatch. */
const FRESH_START_STATUSES: Status[] = ["unsorted", "backlog", "dropped"];

/** The timestamps that status changes fill in. Editing any of them by hand ends the undo window. */
const WATCH_HISTORY_FIELDS = ["firstStarted", "lastStarted", "firstFinished", "lastFinished", "finishedCount", "lastDropped"] as const;
type WatchHistory = Pick<EntryTimestamps, (typeof WATCH_HISTORY_FIELDS)[number]>;

const watchHistoryOf = (timestamps: EntryTimestamps): WatchHistory => ({
	firstStarted: timestamps.firstStarted,
	lastStarted: timestamps.lastStarted,
	firstFinished: timestamps.firstFinished,
	lastFinished: timestamps.lastFinished,
	finishedCount: timestamps.finishedCount,
	lastDropped: timestamps.lastDropped,
});

type RecentStatusChange = {
	at: number;
	/** The status and watch history from just before this change, restored if it's undone. */
	statusBefore: Status;
	watchHistoryBefore: WatchHistory;
};

// Each entry's status changes from the last `UNDO_WINDOW_MS`, oldest first, so reverting several
// changes in a row undoes them one at a time. In memory only: losing it on a server restart just
// means a revert after the restart counts as a real change.
const recentStatusChanges = new Map<EntryId, RecentStatusChange[]>();

const saveRecentStatusChanges = (entryId: EntryId, entryChanges: RecentStatusChange[]): void => {
	if (entryChanges.length === 0) recentStatusChanges.delete(entryId);
	else recentStatusChanges.set(entryId, entryChanges);
};

/** The watch history after one status change from `previousStatus` to `newStatus`. */
const watchHistoryAfterStatusChange = (watchHistory: WatchHistory, previousStatus: Status, newStatus: Status, now: number): WatchHistory => {
	if (newStatus === previousStatus) return watchHistory;

	if (newStatus === "watching") {
		if (previousStatus === "watched") return { ...watchHistory, lastStarted: now };
		if (FRESH_START_STATUSES.includes(previousStatus)) return { ...watchHistory, lastStarted: now, firstStarted: watchHistory.firstStarted ?? now };
		return watchHistory;
	}
	if (newStatus === "watched") {
		return { ...watchHistory, lastFinished: now, firstFinished: watchHistory.firstFinished ?? now, finishedCount: watchHistory.finishedCount + 1 };
	}
	if (newStatus === "dropped") {
		return { ...watchHistory, lastDropped: now };
	}
	return watchHistory;
};

/**
 * Returns the entry with its status set to `newStatus` and its watch dates updated to match.
 *
 * Changing the status back to what it was before the latest change, within `UNDO_WINDOW_MS` of
 * that change, undoes it: the watch history from before it comes back, so a mis-click doesn't
 * count as a finish or a rewatch. Only the watch-history fields change; `added` and `updated` are
 * left alone (the route sets `updated`).
 */
export const applyStatusChange = (entry: Entry, newStatus: Status, now: number): Entry => {
	if (newStatus === entry.status) return entry;

	const entryChanges = (recentStatusChanges.get(entry.id) ?? []).filter((change) => now - change.at <= UNDO_WINDOW_MS);
	const latestChange = entryChanges.at(-1);

	if (latestChange && newStatus === latestChange.statusBefore) {
		entryChanges.pop();
		saveRecentStatusChanges(entry.id, entryChanges);
		return { ...entry, status: newStatus, timestamps: { ...entry.timestamps, ...latestChange.watchHistoryBefore } };
	}

	const watchHistoryBefore = watchHistoryOf(entry.timestamps);
	saveRecentStatusChanges(entry.id, [...entryChanges, { at: now, statusBefore: entry.status, watchHistoryBefore }]);

	const watchHistory = watchHistoryAfterStatusChange(watchHistoryBefore, entry.status, newStatus, now);
	return { ...entry, status: newStatus, timestamps: { ...entry.timestamps, ...watchHistory } };
};

/** Timestamps for a new entry. One created as Watched was probably watched in the past, so it counts as finished once with unknown dates. */
export const timestampsForNewEntry = (status: Status, now: number): EntryTimestamps => ({
	added: now,
	updated: now,
	firstStarted: status === "watching" ? now : null,
	lastStarted: status === "watching" ? now : null,
	firstFinished: null,
	lastFinished: null,
	finishedCount: status === "watched" ? 1 : 0,
	lastDropped: null,
});

/** True when a timestamps patch edits watch history by hand. */
export const editsWatchHistory = (timestampChanges: Partial<EntryTimestamps> | undefined): boolean =>
	timestampChanges !== undefined && WATCH_HISTORY_FIELDS.some((fieldName) => fieldName in timestampChanges);

/** Ends the undo window for an entry, e.g. after its watch history was edited by hand, so a revert can't overwrite those edits. */
export const forgetRecentStatusChange = (entryId: EntryId): void => {
	recentStatusChanges.delete(entryId);
};
