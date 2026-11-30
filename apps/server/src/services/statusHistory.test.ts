import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures.ts";
import { applyStatusChange, editsWatchHistory, forgetRecentStatusChange, timestampsForNewEntry } from "./statusHistory.ts";

const MINUTE_MS = 60 * 1000;

describe("applyStatusChange rules", () => {
	it("starts a watch from Backlog: sets first and last started", () => {
		const startedEntry = applyStatusChange(makeEntry({ status: "backlog", progress: 3 }), "watching", 1000);
		expect(startedEntry.status).toBe("watching");
		expect(startedEntry.timestamps.firstStarted).toBe(1000);
		expect(startedEntry.timestamps.lastStarted).toBe(1000);
	});

	it("never touches progress or timestamps.updated", () => {
		const startedEntry = applyStatusChange(makeEntry({ status: "backlog", progress: 3, timestamps: { updated: 2 } }), "watching", 1000);
		expect(startedEntry.progress).toBe(3);
		expect(startedEntry.timestamps.updated).toBe(2);
	});

	it("keeps an existing firstStarted when starting again from Dropped", () => {
		const restartedEntry = applyStatusChange(makeEntry({ status: "dropped", timestamps: { firstStarted: 50 } }), "watching", 1000);
		expect(restartedEntry.timestamps.firstStarted).toBe(50);
		expect(restartedEntry.timestamps.lastStarted).toBe(1000);
	});

	it("treats Watched → Watching as a rewatch: only lastStarted changes", () => {
		const rewatchEntry = applyStatusChange(makeEntry({ status: "watched", timestamps: { finishedCount: 1 } }), "watching", 1000);
		expect(rewatchEntry.timestamps.lastStarted).toBe(1000);
		expect(rewatchEntry.timestamps.firstStarted).toBeNull();
		expect(rewatchEntry.timestamps.finishedCount).toBe(1);
	});

	it("treats On Hold → Watching as a resume: no dates change", () => {
		const resumedEntry = applyStatusChange(makeEntry({ status: "on_hold", timestamps: { lastStarted: 50 } }), "watching", 1000);
		expect(resumedEntry.timestamps.lastStarted).toBe(50);
		expect(resumedEntry.timestamps.firstStarted).toBeNull();
	});

	it("counts a finish: last finished, first finished if empty, finishedCount + 1", () => {
		const finishedEntry = applyStatusChange(makeEntry({ status: "watching", timestamps: { firstFinished: 40, finishedCount: 1 } }), "watched", 1000);
		expect(finishedEntry.timestamps.lastFinished).toBe(1000);
		expect(finishedEntry.timestamps.firstFinished).toBe(40);
		expect(finishedEntry.timestamps.finishedCount).toBe(2);
	});

	it("records a drop", () => {
		expect(applyStatusChange(makeEntry({ status: "watching" }), "dropped", 1000).timestamps.lastDropped).toBe(1000);
	});

	it("does nothing when the status doesn't change", () => {
		const unchangedEntry = makeEntry({ status: "watched", timestamps: { finishedCount: 1 } });
		expect(applyStatusChange(unchangedEntry, "watched", 1000)).toBe(unchangedEntry);
	});
});

describe("applyStatusChange undo window", () => {
	it("restores the dates when a mis-click is reverted within 5 minutes", () => {
		const originalEntry = makeEntry({ status: "watching", timestamps: { firstStarted: 10, lastStarted: 10 } });
		const misclickedEntry = applyStatusChange(originalEntry, "watched", 1000);
		expect(misclickedEntry.timestamps.finishedCount).toBe(1);

		const revertedEntry = applyStatusChange(misclickedEntry, "watching", 1000 + 4 * MINUTE_MS);
		expect(revertedEntry.timestamps).toEqual(originalEntry.timestamps);
	});

	it("treats a revert after 5 minutes as a real change", () => {
		const finishedEntry = applyStatusChange(makeEntry({ status: "watching", timestamps: { firstStarted: 10, lastStarted: 10 } }), "watched", 1000);
		const rewatchEntry = applyStatusChange(finishedEntry, "watching", 1000 + 6 * MINUTE_MS);
		expect(rewatchEntry.timestamps.finishedCount).toBe(1);
		expect(rewatchEntry.timestamps.lastStarted).toBe(1000 + 6 * MINUTE_MS);
	});

	it("keeps both the start and the finish of a quick Backlog → Watching → Watched", () => {
		const startedEntry = applyStatusChange(makeEntry({ status: "backlog" }), "watching", 1000);
		const finishedEntry = applyStatusChange(startedEntry, "watched", 2000);
		expect(finishedEntry.timestamps.firstStarted).toBe(1000);
		expect(finishedEntry.timestamps.finishedCount).toBe(1);
		expect(finishedEntry.timestamps.lastFinished).toBe(2000);
	});

	it("undoes several reverts in a row one at a time", () => {
		const originalEntry = makeEntry({ status: "backlog" });
		const startedEntry = applyStatusChange(originalEntry, "watching", 1000);
		const finishedEntry = applyStatusChange(startedEntry, "watched", 2000);

		const finishUndoneEntry = applyStatusChange(finishedEntry, "watching", 3000);
		expect(finishUndoneEntry.timestamps).toEqual(startedEntry.timestamps);

		const startUndoneEntry = applyStatusChange(finishUndoneEntry, "backlog", 4000);
		expect(startUndoneEntry.timestamps).toEqual(originalEntry.timestamps);
	});

	it("only undoes the latest change: going back to an older status is a real change", () => {
		const startedEntry = applyStatusChange(makeEntry({ status: "backlog" }), "watching", 1000);
		const finishedEntry = applyStatusChange(startedEntry, "watched", 2000);
		expect(applyStatusChange(finishedEntry, "backlog", 3000).timestamps.finishedCount).toBe(1);
	});

	it("restores only watch history, keeping a Date Added edit made in between", () => {
		const misclickedEntry = applyStatusChange(makeEntry({ status: "watching" }), "watched", 1000);
		const editedEntry = { ...misclickedEntry, timestamps: { ...misclickedEntry.timestamps, added: 999 } };
		expect(applyStatusChange(editedEntry, "watching", 2000).timestamps.added).toBe(999);
	});

	it("can't undo past a hand edit of the watch history", () => {
		const finishedEntry = applyStatusChange(makeEntry({ status: "watching" }), "watched", 1000);
		forgetRecentStatusChange(finishedEntry.id);
		expect(applyStatusChange(finishedEntry, "watching", 2000).timestamps.finishedCount).toBe(1);
	});
});

describe("timestampsForNewEntry", () => {
	it("counts an entry created as Watched as finished once, with unknown dates", () => {
		expect(timestampsForNewEntry("watched", 7)).toEqual({
			added: 7,
			updated: 7,
			firstStarted: null,
			lastStarted: null,
			firstFinished: null,
			lastFinished: null,
			finishedCount: 1,
			lastDropped: null,
		});
	});

	it("starts an entry created as Watching now", () => {
		const watchingTimestamps = timestampsForNewEntry("watching", 7);
		expect(watchingTimestamps.firstStarted).toBe(7);
		expect(watchingTimestamps.lastStarted).toBe(7);
		expect(watchingTimestamps.finishedCount).toBe(0);
	});
});

describe("editsWatchHistory", () => {
	it("is true only when a watch-history field is sent", () => {
		expect(editsWatchHistory(undefined)).toBe(false);
		expect(editsWatchHistory({ added: 5 })).toBe(false);
		expect(editsWatchHistory({ added: 5, lastFinished: null })).toBe(true);
		expect(editsWatchHistory({ finishedCount: 2 })).toBe(true);
	});
});
