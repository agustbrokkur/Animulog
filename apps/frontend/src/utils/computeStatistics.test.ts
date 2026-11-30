// Top franchises, media type labels and metadata coverage aren't tested here: B8 in TODO.md says
// they're wrong today, so testing them now would only lock the bugs in. Add tests with that fix.
import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures";
import type { Entry } from "../types/entry";
import type { Section } from "../types/section";
import { computeStatistics } from "./computeStatistics";

const byId = (entries: Entry[]) => Object.fromEntries(entries.map((entry) => [entry.id, entry]));

describe("computeStatistics", () => {
	const rewatchedShow = makeEntry({ status: "watched", progress: 12, score: 8, favorite: true, timestamps: { finishedCount: 3 }, source: { genres: ["Drama", "Comedy"], studios: ["Kyoto Animation"] } });
	const ratedFilm = makeEntry({ status: "watched", progress: 1, score: 6.5, timestamps: { finishedCount: 1 }, source: { genres: ["Drama"] } });
	const backlogShow = makeEntry({ status: "backlog", progress: null });
	const entries = [rewatchedShow, ratedFilm, backlogShow];

	it("adds up entries, episodes, favorites and ratings", () => {
		const statistics = computeStatistics(byId(entries), {}, []);
		expect(statistics.totalEntries).toBe(3);
		expect(statistics.totalEpisodesWatched).toBe(13);
		expect(statistics.favoritesCount).toBe(1);
		expect(statistics.ratedCount).toBe(2);
		expect(statistics.averageRating).toBeCloseTo(7.25);
	});

	it("has no average rating when nothing is rated", () => {
		expect(computeStatistics(byId([backlogShow]), {}, []).averageRating).toBeNull();
	});

	it("counts rewatches as finishedCount - 1", () => {
		const statistics = computeStatistics(byId(entries), {}, []);
		expect(statistics.totalRewatches).toBe(2);
		expect(statistics.topRewatches).toEqual([{ label: rewatchedShow.title, count: 2 }]);
	});

	it("counts statuses, genres and studios", () => {
		const statistics = computeStatistics(byId(entries), {}, []);
		expect(statistics.statusBreakdown.find((slice) => slice.key === "watched")?.count).toBe(2);
		expect(statistics.topGenres).toEqual([
			{ label: "Drama", count: 2 },
			{ label: "Comedy", count: 1 },
		]);
		expect(statistics.studioCount).toBe(1);
	});

	it("puts scores into 1-10 buckets, rounding to the nearest whole number", () => {
		const ratingDistribution = computeStatistics(byId(entries), {}, []).ratingDistribution;
		expect(ratingDistribution).toHaveLength(10);
		expect(ratingDistribution.find((bucket) => bucket.rating === 8)?.count).toBe(1);
		expect(ratingDistribution.find((bucket) => bucket.rating === 7)?.count).toBe(1);
	});

	it("counts additions and finishes in the activity chart's months", () => {
		const now = Date.now();
		const recentEntry = makeEntry({ timestamps: { added: now, lastFinished: now } });
		const activityOverTime = computeStatistics(byId([recentEntry]), {}, []).activityOverTime;
		const currentMonth = activityOverTime[activityOverTime.length - 1];

		expect(activityOverTime).toHaveLength(12);
		expect(currentMonth).toMatchObject({ added: 1, finished: 1 });
	});

	it("ranks sections by how many entries they hold", () => {
		const sections: Record<string, Section> = {
			sec_SMALL: { id: "sec_SMALL", label: "Small", description: null, group: "backlog", system: false, order: 0, kind: "manual", entryIds: [backlogShow.id] },
			sec_BIG: { id: "sec_BIG", label: "Big", description: null, group: "watched", system: false, order: 1, kind: "manual", entryIds: [rewatchedShow.id, ratedFilm.id] },
		};
		const sectionBreakdown = computeStatistics(byId(entries), sections, []).sectionBreakdown;
		expect(sectionBreakdown.map((rankedSection) => [rankedSection.label, rankedSection.count])).toEqual([
			["Big", 2],
			["Small", 1],
		]);
	});
});
