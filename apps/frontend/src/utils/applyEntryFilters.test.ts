import { describe, expect, it } from "vitest";
import { makeEntry } from "../testUtils/entryFixtures";
import { EMPTY_FILTERS } from "@animulog/shared";
import { applyEntryFilters } from "./applyEntryFilters";

describe("applyEntryFilters", () => {
	const watchedFilm = makeEntry({ mediaType: "film", status: "watched", favorite: true, score: 9, tags: ["comfy"], source: { genres: ["Drama"], studios: ["Ghibli"] }, timestamps: { lastFinished: 500 } });
	const backlogShow = makeEntry({ mediaType: "tv", status: "backlog", score: null, totalEpisodesOverride: 12, source: { genres: ["Comedy"], totalEpisodes: 24 } });
	const entries = [watchedFilm, backlogShow];

	it("returns the same list when no filter is active", () => {
		expect(applyEntryFilters(entries, EMPTY_FILTERS)).toBe(entries);
	});

	it("filters by media type, status, favorite, genre, studio and tag", () => {
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, mediaTypes: ["film"] })).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, statuses: ["backlog"] })).toEqual([backlogShow]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, favoriteOnly: true })).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, genres: ["Comedy", "Horror"] })).toEqual([backlogShow]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, studios: ["Ghibli"] })).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, tags: ["comfy"] })).toEqual([watchedFilm]);
	});

	it("leaves out entries with no value when a range is active", () => {
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, scoreRange: { min: 1, max: null } })).toEqual([watchedFilm]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, finishedRange: { from: 400, to: 600 } })).toEqual([watchedFilm]);
	});

	it("uses the episode override before the source's total", () => {
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, episodeRange: { min: null, max: 12 } })).toEqual([backlogShow]);
		expect(applyEntryFilters(entries, { ...EMPTY_FILTERS, episodeRange: { min: 13, max: null } })).toEqual([]);
	});
});
