import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures";
import { asSectionId, EMPTY_FILTERS, type Section, type SectionId, UNSORTED_SECTION_ID } from "@animulog/shared";
import { applyEntryFilters } from "./applyEntryFilters";

// What a date input gives for a chosen day: midnight UTC that day
const chosenDay = (year: number, monthIndex: number, day: number) => Date.UTC(year, monthIndex, day);
// A moment on the local clock
const localTime = (year: number, monthIndex: number, day: number, hour: number, minute = 0) => new Date(year, monthIndex, day, hour, minute).getTime();

const NO_SECTIONS: Record<SectionId, Section> = {};

describe("applyEntryFilters", () => {
	const watchedFilm = makeEntry({ mediaType: "film", status: "watched", favorite: true, score: 9, tags: ["comfy"], source: { genres: ["Drama"], studios: ["Ghibli"] }, timestamps: { lastFinished: localTime(2024, 4, 10, 15) } });
	const backlogShow = makeEntry({ mediaType: "tv", status: "backlog", score: null, totalEpisodesOverride: 12, source: { genres: ["Comedy"], totalEpisodes: 24 } });
	const entries = [watchedFilm, backlogShow];

	it("returns the same list when no filter is active", () => {
		expect(applyEntryFilters(entries, EMPTY_FILTERS, NO_SECTIONS)).toBe(entries);
	});

	it("filters by media type, status, favorite, genre, studio and tag", () => {
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, mediaTypes: ["film"] }, NO_SECTIONS)).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, statuses: ["backlog"] }, NO_SECTIONS)).toEqual([backlogShow]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, favoriteOnly: true }, NO_SECTIONS)).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, genres: ["Comedy", "Horror"] }, NO_SECTIONS)).toEqual([backlogShow]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, studios: ["Ghibli"] }, NO_SECTIONS)).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, tags: ["comfy"] }, NO_SECTIONS)).toEqual([watchedFilm]);
	});

	it("leaves out entries with no value when a range is active", () => {
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, scoreRange: { min: 1, max: null } }, NO_SECTIONS)).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, finishedRange: { from: chosenDay(2024, 4, 1), to: chosenDay(2024, 4, 31) } }, NO_SECTIONS)).toEqual([watchedFilm]);
	});

	it("uses the episode override before the source's total", () => {
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, episodeRange: { min: null, max: 12 } }, NO_SECTIONS)).toEqual([backlogShow]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, episodeRange: { min: 13, max: null } }, NO_SECTIONS)).toEqual([]);
	});

	it("includes the whole of both end days, on the local clock for watch dates (B16)", () => {
		const finishedOn = (from: number | null, to: number | null) => applyEntryFilters([watchedFilm], { ...EMPTY_FILTERS, finishedRange: { from, to } }, NO_SECTIONS);
		expect(finishedOn(null, chosenDay(2024, 4, 10))).toEqual([watchedFilm]);
		expect(finishedOn(chosenDay(2024, 4, 10), null)).toEqual([watchedFilm]);
		expect(finishedOn(chosenDay(2024, 4, 10), chosenDay(2024, 4, 10))).toEqual([watchedFilm]);
		expect(finishedOn(null, chosenDay(2024, 4, 9))).toEqual([]);
		expect(finishedOn(chosenDay(2024, 4, 11), null)).toEqual([]);

		const lateNight = makeEntry({ timestamps: { lastFinished: localTime(2024, 4, 10, 23, 59) } });
		const justAfterMidnight = makeEntry({ timestamps: { lastFinished: localTime(2024, 4, 11, 0, 1) } });
		expect(applyEntryFilters([lateNight, justAfterMidnight], { ...EMPTY_FILTERS, finishedRange: { from: null, to: chosenDay(2024, 4, 10) } }, NO_SECTIONS)).toEqual([lateNight]);
	});

	it("compares air dates as calendar days in UTC (B16)", () => {
		const airedOnTenthOfMay = makeEntry({ source: { airedFrom: Date.UTC(2024, 4, 10) } });
		const airedOn = (from: number | null, to: number | null) => applyEntryFilters([airedOnTenthOfMay], { ...EMPTY_FILTERS, airedRange: { from, to } }, NO_SECTIONS);
		expect(airedOn(chosenDay(2024, 4, 10), chosenDay(2024, 4, 10))).toEqual([airedOnTenthOfMay]);
		expect(airedOn(null, chosenDay(2024, 4, 9))).toEqual([]);
		expect(airedOn(chosenDay(2024, 4, 11), null)).toEqual([]);
	});

	it("keeps only entries in no manual section other than Unsorted when unsectionedOnly is set", () => {
		const listedSectionId = asSectionId("sec_LISTED");
		const sections: Record<SectionId, Section> = {
			[listedSectionId]: { id: listedSectionId, label: "Listed", description: null, group: "backlog", system: false, order: 0, kind: "manual", entryIds: [backlogShow.id] },
			[UNSORTED_SECTION_ID]: { id: UNSORTED_SECTION_ID, label: "Unsorted", description: null, group: "other", system: true, order: 1, kind: "manual", entryIds: [watchedFilm.id] },
		};
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, unsectionedOnly: true }, sections)).toEqual([watchedFilm]);
	});
});
