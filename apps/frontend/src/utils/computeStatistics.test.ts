import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures";
import { asEntryId, asFranchiseId, asSectionId, type Franchise, type Section, type SectionId } from "@animulog/shared";
import { computeStatistics } from "./computeStatistics";

const byId = <Item extends { id: string }>(items: Item[]) => Object.fromEntries(items.map((item) => [item.id, item]));

describe("computeStatistics fixes from B8", () => {
	it("ranks your stored franchises by size, counting only entries that exist", () => {
		const [firstSeason, secondSeason, film] = [makeEntry(), makeEntry(), makeEntry()];
		const franchises: Franchise[] = [
			{ id: asFranchiseId("fr_SMALL"), title: "Small", coverUrl: null, entryIds: [film.id] },
			{ id: asFranchiseId("fr_BIG"), title: "Big", coverUrl: null, entryIds: [firstSeason.id, secondSeason.id, asEntryId("ent_DELETED")] },
			{ id: asFranchiseId("fr_EMPTY"), title: "Empty", coverUrl: null, entryIds: [asEntryId("ent_DELETED")] },
		];

		expect(computeStatistics(byId([firstSeason, secondSeason, film]), {}, byId(franchises)).topFranchises).toEqual([
			{ label: "Big", count: 2 },
			{ label: "Small", count: 1 },
		]);
	});

	it("labels media types the same way as the rest of the app", () => {
		const labels = computeStatistics(byId([makeEntry({ mediaType: "film" })]), {}, {}).mediaTypeBreakdown.map((slice) => slice.label);
		expect(labels).toEqual(["Film", "TV", "OVA", "Special", "Other"]);
	});

	it("doesn't count legacy placeholder sources as fetched", () => {
		const entries = [makeEntry({ source: {} }), makeEntry({ source: { provider: "legacy" } }), makeEntry({ source: null }), makeEntry({ source: { provider: "anilist" } })];
		expect(computeStatistics(byId(entries), {}, {}).metadataCoverage).toBe(50);
	});
});

describe("computeStatistics", () => {
	const rewatchedShow = makeEntry({ status: "watched", progress: 12, score: 8, favorite: true, timestamps: { finishedCount: 3 }, source: { genres: ["Drama", "Comedy"], studios: ["Kyoto Animation"] } });
	const ratedFilm = makeEntry({ status: "watched", progress: 1, score: 6.5, timestamps: { finishedCount: 1 }, source: { genres: ["Drama"] } });
	const backlogShow = makeEntry({ status: "backlog", progress: null });
	const entries = [rewatchedShow, ratedFilm, backlogShow];

	it("adds up entries, episodes, favorites and ratings", () => {
		const statistics = computeStatistics(byId(entries), {}, {});
		expect(statistics.totalEntries).toBe(3);
		expect(statistics.totalEpisodesWatched).toBe(13);
		expect(statistics.favoritesCount).toBe(1);
		expect(statistics.ratedCount).toBe(2);
		expect(statistics.averageRating).toBeCloseTo(7.25);
	});

	it("has no average rating when nothing is rated", () => {
		expect(computeStatistics(byId([backlogShow]), {}, {}).averageRating).toBeNull();
	});

	it("counts rewatches as finishedCount - 1", () => {
		const statistics = computeStatistics(byId(entries), {}, {});
		expect(statistics.totalRewatches).toBe(2);
		expect(statistics.topRewatches).toEqual([{ label: rewatchedShow.title, count: 2 }]);
	});

	it("counts statuses, genres and studios", () => {
		const statistics = computeStatistics(byId(entries), {}, {});
		expect(statistics.statusBreakdown.find((slice) => slice.key === "watched")?.count).toBe(2);
		expect(statistics.topGenres).toEqual([
			{ label: "Drama", count: 2 },
			{ label: "Comedy", count: 1 },
		]);
		expect(statistics.studioCount).toBe(1);
	});

	it("puts scores into 1-10 buckets, rounding to the nearest whole number", () => {
		const ratingDistribution = computeStatistics(byId(entries), {}, {}).ratingDistribution;
		expect(ratingDistribution).toHaveLength(10);
		expect(ratingDistribution.find((bucket) => bucket.rating === 8)?.count).toBe(1);
		expect(ratingDistribution.find((bucket) => bucket.rating === 7)?.count).toBe(1);
	});

	it("counts additions and finishes in the activity chart's months", () => {
		const now = Date.now();
		const recentEntry = makeEntry({ timestamps: { added: now, lastFinished: now } });
		const activityOverTime = computeStatistics(byId([recentEntry]), {}, {}).activityOverTime;
		const currentMonth = activityOverTime[activityOverTime.length - 1];

		expect(activityOverTime).toHaveLength(12);
		expect(currentMonth).toMatchObject({ added: 1, finished: 1 });
	});

	it("ranks sections by how many entries they hold", () => {
		const [smallSectionId, bigSectionId] = [asSectionId("sec_SMALL"), asSectionId("sec_BIG")];
		const sections: Record<SectionId, Section> = {
			[smallSectionId]: { id: smallSectionId, label: "Small", description: null, group: "backlog", system: false, order: 0, kind: "manual", entryIds: [backlogShow.id] },
			[bigSectionId]: { id: bigSectionId, label: "Big", description: null, group: "watched", system: false, order: 1, kind: "manual", entryIds: [rewatchedShow.id, ratedFilm.id] },
		};
		const sectionBreakdown = computeStatistics(byId(entries), sections, {}).sectionBreakdown;
		expect(sectionBreakdown.map((rankedSection) => [rankedSection.label, rankedSection.count])).toEqual([
			["Big", 2],
			["Small", 1],
		]);
	});
});
