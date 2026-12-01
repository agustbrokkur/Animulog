import { describe, expect, it } from "vitest";
import type { Animu, Entry, Relation, Status } from "@animulog/shared";
import { makeEntry } from "../testUtils/entryFixtures";
import { franchiseProgress, franchiseUpNextEntries } from "./franchiseProgress";

const libraryOf = (entries: Entry[], relations: Relation[]): Animu => ({
	entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
	sections: {},
	franchises: {},
	relations,
	dismissedRelations: [],
	dismissedFranchiseSuggestions: [],
});

const season = (title: string, status: Status, airedYear: number) =>
	makeEntry({
		title,
		status,
		timestamps: { finishedCount: status === "watched" ? 1 : 0 },
		source: { airedFrom: Date.UTC(airedYear, 0, 1), totalEpisodes: 12, episodeDuration: 20 },
	});

describe("franchiseProgress", () => {
	it("puts the entry after what you've watched up next, with a side story as another choice", () => {
		const first = season("First", "watched", 2010);
		const second = season("Second", "backlog", 2012);
		const third = season("Third", "backlog", 2014);
		const sideStory = season("Side story", "backlog", 2011);
		const relations: Relation[] = [
			{ from: first.id, to: second.id, kind: "sequel" },
			{ from: second.id, to: third.id, kind: "sequel" },
			{ from: first.id, to: sideStory.id, kind: "side_story" },
		];
		const progress = franchiseProgress([first.id, sideStory.id, second.id, third.id], libraryOf([first, second, third, sideStory], relations));
		expect(progress.upNext).toEqual({ entry: sideStory, reason: "next" });
		expect(progress.alsoReady).toEqual([second]);
		expect(progress).toMatchObject({
			watchedCount: 1,
			doneCount: 1,
			totalEpisodes: 48,
			episodesSeen: 12,
			totalHours: 16,
			hoursSeen: 4,
			firstAiredYear: 2010,
			lastAiredYear: 2014,
		});
		expect(progress.positionOf.get(third.id)).toBe(4);
	});

	it("goes on with something already started, says where to start when nothing is watched, and has nothing up next once everything's done", () => {
		const first = season("First", "watched", 2010);
		const second = season("Second", "on_hold", 2012);
		expect(franchiseProgress([first.id, second.id], libraryOf([first, second], [])).upNext).toEqual({ entry: second, reason: "continue" });

		const unwatched = season("Unwatched", "backlog", 2010);
		expect(franchiseProgress([unwatched.id], libraryOf([unwatched], [])).upNext?.reason).toBe("start");

		const dropped = season("Dropped", "dropped", 2012);
		expect(franchiseProgress([first.id, dropped.id], libraryOf([first, dropped], [])).upNext).toBeNull();
	});

	it("lists what's next in each franchise you've started, from suggestions too", () => {
		const first = season("First", "watched", 2010);
		const second = season("Second", "backlog", 2012);
		const library = libraryOf([first, second], [{ from: first.id, to: second.id, kind: "sequel" }]);
		const upNext = franchiseUpNextEntries(library, [{ key: "k", entryIds: [first.id, second.id], franchiseId: null, title: "Show" }]);
		expect(upNext).toEqual([{ entry: second, franchiseTitle: "Show" }]);
	});
});
