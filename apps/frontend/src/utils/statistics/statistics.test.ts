import { describe, expect, it } from "vitest";
import { type Animu, asSectionId, type Entry, type Relation } from "@animulog/shared";
import { makeEntry } from "../../testUtils/entryFixtures";
import { episodesSeen } from "../episodes";
import { lengthBandIndex } from "./common";
import { addUpWatchTime, computeOverviewStatistics, sharedMatchGroups } from "./overviewStatistics";
import { computeBacklogStatistics } from "./backlogStatistics";
import { computeTasteStatistics, rankBy, type RankingRow } from "./tasteStatistics";
import { computeHabitsStatistics } from "./habitsStatistics";
import { computeAiredYear, computeWatchedYear, yearsWithFinishes } from "./yearStatistics";

const libraryOf = (entries: Entry[], relations: Relation[] = []): Animu => ({
	entries: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
	sections: {},
	franchises: {},
	relations,
	dismissedRelations: [],
	dismissedFranchiseSuggestions: [],
});

// Local times, so the tests pass in any time zone
const localTime = (year: number, month: number, day: number, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute).getTime();
const airedOn = (year: number, month = 1) => Date.UTC(year, month - 1, 15);

describe("episodes and hours watched", () => {
	it("counts progress, or every episode of something finished whose progress was never set", () => {
		expect(episodesSeen(makeEntry({ progress: 5, timestamps: { finishedCount: 1 }, source: { totalEpisodes: 12 } }))).toBe(5);
		expect(episodesSeen(makeEntry({ progress: null, timestamps: { finishedCount: 1 }, source: { totalEpisodes: 12 } }))).toBe(12);
		expect(episodesSeen(makeEntry({ progress: null, timestamps: { finishedCount: 1 }, totalEpisodesOverride: 13, source: { totalEpisodes: 12 } }))).toBe(13);
		expect(episodesSeen(makeEntry({ progress: null, timestamps: { finishedCount: 0 }, source: { totalEpisodes: 12 } }))).toBe(0);
	});

	it("adds up hours from episode lengths, and counts the entries it couldn't time", () => {
		const timedShow = makeEntry({ progress: 10, source: { episodeDuration: 24 } });
		const finishedFilm = makeEntry({ mediaType: "film", timestamps: { finishedCount: 1 }, source: { totalEpisodes: 1, episodeDuration: 120 } });
		const untimedShow = makeEntry({ progress: 3, source: {} });
		const unwatchedShow = makeEntry({ progress: null, source: {} });
		expect(addUpWatchTime([timedShow, finishedFilm, untimedShow, unwatchedShow])).toEqual({ episodes: 14, hours: 6, entriesWithoutDuration: 1 });
	});

	it("puts episode counts in length bands, with nothing for an unknown length", () => {
		expect([1, 6, 7, 13, 14, 26, 27, 52, 53, 100, 101, 1200].map(lengthBandIndex)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
		expect(lengthBandIndex(null)).toBeNull();
		expect(lengthBandIndex(0)).toBeNull();
	});
});

describe("Overview tab", () => {
	const firstSeason = makeEntry({ status: "watched", source: { externalId: "10", totalEpisodes: 12, episodeDuration: 24 } });
	const secondSeason = makeEntry({ status: "backlog", source: { externalId: "11", totalEpisodes: 12, episodeDuration: 20, communityRating: 8.4 } });
	const droppedSequel = makeEntry({ status: "dropped", source: { externalId: "12", totalEpisodes: 12 } });
	const notStarted = makeEntry({ status: "watching", progress: 0, source: { externalId: "20", totalEpisodes: 24, episodeDuration: 24 } });
	const longShow = makeEntry({ status: "on_hold", progress: 10, title: "Long show", source: { externalId: "21", totalEpisodes: 1000, episodeDuration: 24 } });
	const allSeen = makeEntry({ status: "on_hold", progress: 1, source: { externalId: "22", totalEpisodes: 1 } });
	const duplicate = makeEntry({ status: "backlog", source: { externalId: "10" } });
	const unmatched = makeEntry({ status: "unsorted" });
	const library = libraryOf(
		[firstSeason, secondSeason, droppedSequel, notStarted, longShow, allSeen, duplicate, unmatched],
		[
			{ from: firstSeason.id, to: secondSeason.id, kind: "sequel" },
			{ from: firstSeason.id, to: droppedSequel.id, kind: "sequel" },
		],
	);
	const overview = computeOverviewStatistics(library);

	it("counts sequels of watched entries that aren't watched or dropped", () => {
		expect(overview.sequelsWaiting.count).toBe(1);
		expect(overview.sequelsWaiting.episodes).toBe(12);
		expect(overview.sequelsWaiting.hours).toBe(4);
		expect(overview.sequelsWaiting.highestRated.map((example) => example.entryId)).toEqual([secondSeason.id]);
	});

	it("splits what's in progress by how far along it is, and names an entry with most of the hours left", () => {
		const bucketCounts = Object.fromEntries(overview.inProgress.buckets.map((bucket) => [bucket.key, bucket.count]));
		expect(bucketCounts).toEqual({ notStarted: 1, underQuarter: 1, furtherAlong: 0, allSeen: 1 });
		expect(overview.inProgress.largestShare?.title).toBe("Long show");
		expect(overview.inProgress.hoursLeft).toBeCloseTo((24 * 24 + 990 * 24) / 60);
	});

	it("finds housekeeping: unsorted, unmatched, shared matches and seen but not marked", () => {
		expect(overview.housekeeping.unsorted).toBe(1);
		expect(overview.housekeeping.withoutAniList).toBe(1);
		expect(overview.housekeeping.sharedMatchGroups.map((group) => group.map((entry) => entry.id).sort())).toEqual([[firstSeason.id, duplicate.id].sort()]);
		expect(overview.housekeeping.seenButNotMarked).toEqual([allSeen]);
	});

	it("ignores legacy placeholders when looking for shared matches", () => {
		const legacyPair = [makeEntry({ source: { provider: "legacy", externalId: "x" } }), makeEntry({ source: { provider: "legacy", externalId: "x" } })];
		expect(sharedMatchGroups(legacyPair)).toEqual([]);
	});
});

describe("Backlog tab", () => {
	const shortTopRated = makeEntry({ status: "backlog", source: { totalEpisodes: 12, episodeDuration: 24, communityRating: 8.7 } });
	const shortLowRated = makeEntry({ status: "backlog", source: { totalEpisodes: 6, episodeDuration: 24, communityRating: 6.1 } });
	const veryLong = makeEntry({ status: "backlog", source: { totalEpisodes: 200, episodeDuration: 24, communityRating: 7.2 } });
	const lengthUnknown = makeEntry({ status: "backlog", source: { communityRating: 9 } });
	const watched = makeEntry({ status: "watched", source: { totalEpisodes: 12, episodeDuration: 24, communityRating: 9 } });
	const library = { ...libraryOf([shortTopRated, shortLowRated, veryLong, lengthUnknown, watched]), sections: {} };
	const backlog = computeBacklogStatistics(library);

	it("adds up only the backlog, and says how many have no length", () => {
		expect(backlog.totals).toEqual({ entries: 4, episodes: 218, hours: (218 * 24) / 60, entriesWithoutLength: 1 });
	});

	it("shares entries and hours out by length band", () => {
		expect(backlog.byLength.map((row) => row.entries)).toEqual([1, 1, 0, 0, 0, 1]);
		expect(backlog.byLength[5].hourShare).toBeCloseTo(200 / 218);
	});

	it("counts length × score squares and the short, highly rated ones", () => {
		expect(backlog.lengthScoreGrid[0]).toEqual([1, 0, 0, 0]);
		expect(backlog.lengthScoreGrid[1]).toEqual([0, 0, 0, 1]);
		expect(backlog.lengthScoreGrid[5]).toEqual([0, 1, 0, 0]);
		expect(backlog.shortAndHighlyRated.count).toBe(1);
		expect(backlog.longest.map((example) => example.detail)).toEqual(["80 h"]);
	});

	it("lists the Backlog group's sections by size", () => {
		const backlogSectionId = asSectionId("sec_BACKLOG");
		const withSections = {
			...library,
			sections: {
				[backlogSectionId]: {
					id: backlogSectionId,
					label: "To watch",
					description: null,
					group: "backlog" as const,
					system: false,
					order: 0,
					kind: "manual" as const,
					entryIds: [shortTopRated.id, veryLong.id],
				},
			},
		};
		expect(computeBacklogStatistics(withSections).sections.map(({ section, count }) => [section.label, count])).toEqual([["To watch", 2]]);
	});
});

describe("Taste tab", () => {
	const row = (label: string, total: number, watched: number, hours = 0): RankingRow => ({ label, total, watched, hours });

	it("ranks % watched among the most common only, so a tiny group can't top it", () => {
		const rows = [row("Big", 100, 50), row("Tiny", 1, 1), ...Array.from({ length: 10 }, (_, rowIndex) => row(`Mid ${rowIndex}`, 20 + rowIndex, 15))];
		const ranked = rankBy(rows, "share");
		expect(ranked).toHaveLength(10);
		expect(ranked.map((rankedRow) => rankedRow.label)).not.toContain("Tiny");
		expect(ranked[0].label).toBe("Mid 1");
	});

	it("ranks by entries and by hours", () => {
		const rows = [row("A", 5, 1, 100), row("B", 10, 2, 10)];
		expect(rankBy(rows, "count").map((rankedRow) => rankedRow.label)).toEqual(["B", "A"]);
		expect(rankBy(rows, "hours").map((rankedRow) => rankedRow.label)).toEqual(["A", "B"]);
	});

	it("covers years aired, score spread and the extremes of what's been watched", () => {
		const entries = [
			makeEntry({ status: "watched", title: "Best", source: { airedFrom: airedOn(2020), communityRating: 9 } }),
			makeEntry({ status: "watched", title: "Worst", source: { airedFrom: airedOn(2020), communityRating: 4 } }),
			makeEntry({ status: "backlog", source: { airedFrom: airedOn(2021), communityRating: 8.2 } }),
			makeEntry({ status: "backlog", source: { airedFrom: airedOn(2021), communityRating: 6 } }),
		];
		const taste = computeTasteStatistics(libraryOf(entries));
		expect(taste.years).toEqual([
			{ year: 2020, total: 2, watched: 2 },
			{ year: 2021, total: 2, watched: 0 },
		]);
		expect(taste.biggestGapYear?.year).toBe(2021);
		expect(taste.decades).toEqual([{ decade: 2020, total: 4, watched: 2 }]);
		expect(taste.backlogHighShare).toBe(0.5);
		expect(taste.watchedHighShare).toBe(0.5);
		expect(taste.highestRatedWatched.map((example) => example.title)).toEqual(["Best", "Worst"]);
		expect(taste.lowestRatedWatched[0].title).toBe("Worst");
		expect(taste.personalScores).toBeNull();
	});

	it("works out mean, spread and disagreements once entries have scores", () => {
		const entries = [makeEntry({ score: 6, source: { communityRating: 8 } }), makeEntry({ score: 8, source: { communityRating: 8 } }), makeEntry({ score: 10 })];
		const personal = computeTasteStatistics(libraryOf(entries)).personalScores;
		expect(personal?.mean).toBe(8);
		expect(personal?.standardDeviation).toBeCloseTo(Math.sqrt(8 / 3));
		expect(personal?.disagreements.map((disagreement) => disagreement.difference)).toEqual([-2, 0]);
		expect(personal?.distribution.find((bucket) => bucket.score === 10)?.count).toBe(1);
	});
});

describe("Habits tab", () => {
	const dropped = [3, 3, 3, 1, 9].map((progress) => makeEntry({ status: "dropped", progress, source: { totalEpisodes: 12, genres: ["Romance"], communityRating: 6 } }));
	const watched = Array.from({ length: 20 }, () =>
		makeEntry({ status: "watched", timestamps: { finishedCount: 1 }, source: { totalEpisodes: 12, episodeDuration: 24, genres: ["Romance"], communityRating: 7.6 } }),
	);
	const habits = computeHabitsStatistics(libraryOf([...dropped, ...watched]), new Date(2026, 11, 1));

	it("finds the episode drops happen at, with later episodes in the last column", () => {
		expect(habits.commonDropEpisode).toEqual({ episode: 3, count: 3 });
		expect(habits.droppedByThirdEpisode).toBe(4);
		expect(habits.dropEpisodes.at(-1)).toMatchObject({ orLater: true, count: 1 });
		expect(habits.furthestBeforeDropping[0].detail).toBe("episode 9 of 12");
	});

	it("compares drop scores with watched scores and works out drop rates", () => {
		expect(habits.dropScores[0]).toMatchObject({ droppedShare: 1, watchedShare: 0 });
		expect(habits.dropsAboveWatchedAverage).toBe(0);
		expect(habits.dropRates).toEqual([{ label: "Romance", dropped: 5, decided: 25, rate: 0.2 }]);
	});

	it("splits endings and watch time by length, and has no activity without finish dates", () => {
		expect(habits.endings[1]).toMatchObject({ watched: 20, dropped: 5, paused: 0, total: 25 });
		expect(habits.watchTime[1]).toMatchObject({ entries: 20, share: 1 });
		expect(habits.watchTime[1].hours).toBeCloseTo(96);
		expect(habits.activity).toBeNull();
	});

	it("counts finishes per month and the longest run of days, once finish dates exist", () => {
		const finishedOn = (day: number) =>
			makeEntry({ status: "watched", timestamps: { firstFinished: localTime(2026, 11, day), lastFinished: localTime(2026, 11, day), finishedCount: 1 } });
		const activity = computeHabitsStatistics(libraryOf([finishedOn(3), finishedOn(4), finishedOn(5), finishedOn(9)]), new Date(2026, 11, 1)).activity;
		expect(activity?.months.at(-2)?.count).toBe(4);
		expect(activity?.longestStreakDays).toBe(3);
		expect(activity?.years).toEqual([{ year: 2026, count: 4 }]);
	});
});

describe("Years tab", () => {
	it("describes a year aired: seasons, what's left and its rank by size", () => {
		const entries = [
			makeEntry({ status: "watched", progress: 12, source: { airedFrom: airedOn(2024, 1), totalEpisodes: 12, episodeDuration: 24, communityRating: 7, genres: ["Drama"] } }),
			makeEntry({ status: "backlog", source: { airedFrom: airedOn(2024, 4), totalEpisodes: 12, episodeDuration: 24, communityRating: 8 } }),
			makeEntry({ status: "watching", progress: 4, source: { airedFrom: airedOn(2024, 10), totalEpisodes: 12, episodeDuration: 30, communityRating: 9 } }),
			makeEntry({ status: "dropped", source: { airedFrom: airedOn(2024, 10), totalEpisodes: 12 } }),
			makeEntry({ status: "watched", source: { airedFrom: airedOn(2023) } }),
		];
		const year = computeAiredYear(entries, 2024);
		expect(year).toMatchObject({ total: 4, watched: 1, sizeRank: 1, inBacklog: 1 });
		expect(year?.seasons.map((season) => season.total)).toEqual([1, 1, 0, 2]);
		expect(year?.left).toMatchObject({ count: 2, episodes: 20, hours: (12 * 24 + 8 * 30) / 60, shortCount: 2, averageScore: 8.5, watchedAverageScore: 7 });
		expect(computeAiredYear(entries, 1999)).toBeNull();
	});

	it("lists the years with a first or latest finish, newest first", () => {
		const entries = [
			makeEntry({ timestamps: { firstFinished: localTime(2024, 5, 1), lastFinished: localTime(2026, 2, 1), finishedCount: 2 } }),
			makeEntry({ timestamps: { firstFinished: localTime(2025, 1, 1), lastFinished: localTime(2025, 1, 1), finishedCount: 1 } }),
			makeEntry({ status: "watched", timestamps: { finishedCount: 1 } }),
		];
		expect(yearsWithFinishes(entries)).toEqual([2026, 2025, 2024]);
	});

	it("builds a year in review from finish dates, counting late 31 December in that year", () => {
		const rewatched = makeEntry({
			title: "Rewatched",
			progress: 12,
			timestamps: {
				firstStarted: localTime(2025, 3, 1),
				lastStarted: localTime(2026, 5, 28),
				firstFinished: localTime(2025, 3, 10),
				lastFinished: localTime(2026, 6, 1),
				finishedCount: 2,
			},
			source: { airedFrom: airedOn(2020), genres: ["Drama"], episodeDuration: 24 },
		});
		const newYearsEve = makeEntry({
			title: "New Year's Eve",
			progress: 1,
			timestamps: {
				lastStarted: localTime(2026, 12, 31, 20),
				firstFinished: localTime(2026, 12, 31, 23, 50),
				lastFinished: localTime(2026, 12, 31, 23, 50),
				finishedCount: 1,
			},
			source: { airedFrom: airedOn(2026), genres: ["Drama", "Comedy"], episodeDuration: 100 },
		});
		const year = computeWatchedYear([rewatched, newYearsEve], 2026);
		expect(year).toMatchObject({ finished: 2, finishedYearBefore: 1, rewatched: 1, newThatYear: 1, fromEarlier: 1, episodes: 13 });
		expect(year.hours).toBeCloseTo((12 * 24 + 100) / 60);
		expect(year.months[11].count).toBe(1);
		expect(year.months[5]).toMatchObject({ count: 1, countYearBefore: 0 });
		expect(year.startToFinish.map((bucket) => bucket.count)).toEqual([1, 1, 0, 0, 0]);
		expect(year.lastFinished?.title).toBe("New Year's Eve");
		expect(year.genres[0]).toMatchObject({ label: "Drama", count: 2, yearShare: 1 });
		expect(computeWatchedYear([rewatched, newYearsEve], 2027).finished).toBe(0);
	});
});
