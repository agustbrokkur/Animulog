import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures";
import { computeYearInReview, yearsWithFinishes } from "./yearInReview";

// Local times, so the tests pass in any time zone
const localTime = (year: number, month: number, day: number, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute).getTime();

describe("yearsWithFinishes", () => {
	it("lists the years with a first or latest finish, newest first", () => {
		const entries = [
			makeEntry({ timestamps: { firstFinished: localTime(2024, 5, 1), lastFinished: localTime(2026, 2, 1), finishedCount: 2 } }),
			makeEntry({ timestamps: { firstFinished: localTime(2025, 1, 1), lastFinished: localTime(2025, 1, 1), finishedCount: 1 } }),
			makeEntry({ status: "watched", timestamps: { finishedCount: 1 } }),
		];
		expect(yearsWithFinishes(entries)).toEqual([2026, 2025, 2024]);
	});
});

describe("computeYearInReview", () => {
	const rewatchedShow = makeEntry({
		title: "Rewatched",
		score: 9,
		progress: 12,
		timestamps: { firstFinished: localTime(2025, 3, 10), lastFinished: localTime(2026, 6, 1), finishedCount: 2 },
		source: { genres: ["Drama"], studios: ["Studio A"], episodeDuration: 24 },
	});
	const newYearsEveFilm = makeEntry({
		title: "New Year's Eve",
		score: 7,
		progress: 1,
		timestamps: { firstFinished: localTime(2026, 12, 31, 23, 50), lastFinished: localTime(2026, 12, 31, 23, 50), finishedCount: 1 },
		source: { genres: ["Drama", "Comedy"], studios: ["Studio B"], episodeDuration: 100 },
	});
	const unscoredShow = makeEntry({
		title: "Unscored",
		progress: 3,
		timestamps: { firstFinished: localTime(2026, 2, 1), lastFinished: localTime(2026, 2, 1), finishedCount: 1 },
	});
	const finishedWithoutDates = makeEntry({ title: "No dates", status: "watched", score: 10, timestamps: { finishedCount: 1 } });
	const entries = [rewatchedShow, newYearsEveFilm, unscoredShow, finishedWithoutDates];

	it("counts an entry in every year it was finished in", () => {
		expect(computeYearInReview(entries, 2025).finishedCount).toBe(1);
		expect(computeYearInReview(entries, 2026).finishedCount).toBe(3);
	});

	it("counts a finish late on 31 December in that year, by your own clock", () => {
		expect(computeYearInReview(entries, 2027).finishedCount).toBe(0);
		expect(computeYearInReview(entries, 2026).lastFinished?.title).toBe("New Year's Eve");
	});

	it("adds up episodes and hours of the entries finished that year", () => {
		const review = computeYearInReview(entries, 2026);
		expect(review.episodesWatched).toBe(12 + 1 + 3);
		expect(review.hoursWatched).toBeCloseTo((12 * 24 + 100) / 60);
		expect(review.entriesWithoutDuration).toBe(1);
	});

	it("ranks genres, studios and scores among that year's finishes only", () => {
		const review = computeYearInReview(entries, 2026);
		expect(review.topGenres).toEqual([
			{ label: "Drama", count: 2 },
			{ label: "Comedy", count: 1 },
		]);
		expect(review.topStudios.map((studio) => studio.label)).toEqual(["Studio A", "Studio B"]);
		expect(review.highestRated.map((rated) => rated.title)).toEqual(["Rewatched", "New Year's Eve"]);
	});

	it("finds the first and last finish of the year", () => {
		const review = computeYearInReview(entries, 2026);
		expect(review.firstFinished).toMatchObject({ title: "Unscored", finishedAt: localTime(2026, 2, 1) });
		expect(review.lastFinished).toMatchObject({ title: "New Year's Eve", finishedAt: localTime(2026, 12, 31, 23, 50) });
	});

	it("uses the finish that falls in the year when the other one doesn't", () => {
		expect(computeYearInReview(entries, 2025).firstFinished).toMatchObject({ title: "Rewatched", finishedAt: localTime(2025, 3, 10) });
	});
});
