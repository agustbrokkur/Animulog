// utils/statistics/backlogStatistics.ts
// The Statistics Backlog tab: the backlog in time, by length, by length and AniList score, and by section.
import { type Animu, type Entry, isManualSection, type NumberRange, type Section, sortedSections } from "@animulog/shared";
import { sectionEntryIds } from "../sectionMembership";
import { addUpBacklog, type BacklogTotals } from "./overviewStatistics";
import {
	byCommunityScoreDescending,
	communityScoreOf,
	EXAMPLE_COUNT,
	type ExampleEntry,
	exampleOf,
	formatHours,
	LENGTH_BANDS,
	lengthBandIndex,
	LONG_BAND_INDEX,
	scoreAndLengthDetail,
	share,
	SHORT_SHOW_MAX_EPISODES,
	sumOf,
	totalEpisodesOf,
	totalHoursOf,
} from "./common";

export interface BacklogLengthRow {
	bandIndex: number;
	label: string;
	entries: number;
	hours: number;
	/** Of the backlog entries whose length is known. */
	entryShare: number;
	hourShare: number;
}

/** AniList score columns of the length × score grid. `range` is what the Library filter uses for the column. */
export interface ScoreColumn {
	label: string;
	range: NumberRange;
	contains: (score: number) => boolean;
}

export const SCORE_COLUMNS: readonly ScoreColumn[] = [
	{ label: "Under 7", range: { min: null, max: 6.99 }, contains: (score) => score < 7 },
	{ label: "7–7.4", range: { min: 7, max: 7.49 }, contains: (score) => score >= 7 && score < 7.5 },
	{ label: "7.5–7.9", range: { min: 7.5, max: 7.99 }, contains: (score) => score >= 7.5 && score < 8 },
	{ label: "8 and up", range: { min: 8, max: null }, contains: (score) => score >= 8 },
];

export interface BacklogStatistics {
	totals: BacklogTotals;
	byLength: BacklogLengthRow[];
	/** The longest shows in the backlog, with their hours. */
	longest: ExampleEntry[];
	longestCount: number;
	/** Rows are length bands, columns are `SCORE_COLUMNS`. */
	lengthScoreGrid: number[][];
	/** Backlog entries with both a length and an AniList score, the ones the grid counts. */
	gridEntries: number;
	shortAndHighlyRated: { count: number; examples: ExampleEntry[] };
	sections: { section: Section; count: number }[];
}

const isShortAndHighlyRated = (entry: Entry): boolean => {
	const totalEpisodes = totalEpisodesOf(entry);
	const communityScore = communityScoreOf(entry);
	return totalEpisodes !== null && totalEpisodes >= 1 && totalEpisodes <= SHORT_SHOW_MAX_EPISODES && communityScore !== null && communityScore >= 8;
};

export const computeBacklogStatistics = (library: Animu): BacklogStatistics => {
	const backlogEntries = Object.values(library.entries).filter((entry) => entry.status === "backlog");
	const entriesByBand = LENGTH_BANDS.map((_band, bandIndex) => backlogEntries.filter((entry) => lengthBandIndex(totalEpisodesOf(entry)) === bandIndex));
	const knownLengthEntries = entriesByBand.flat();
	const knownLengthHours = sumOf(knownLengthEntries, totalHoursOf);

	const byLength = entriesByBand.map((bandEntries, bandIndex) => {
		const hours = sumOf(bandEntries, totalHoursOf);
		return {
			bandIndex,
			label: LENGTH_BANDS[bandIndex].label,
			entries: bandEntries.length,
			hours,
			entryShare: share(bandEntries.length, knownLengthEntries.length),
			hourShare: share(hours, knownLengthHours),
		};
	});

	const longestEntries = [...entriesByBand[LONG_BAND_INDEX]].sort((longer, shorter) => (totalHoursOf(shorter) ?? 0) - (totalHoursOf(longer) ?? 0));
	const lengthScoreGrid = entriesByBand.map((bandEntries) =>
		SCORE_COLUMNS.map(
			(column) =>
				bandEntries.filter((entry) => {
					const communityScore = communityScoreOf(entry);
					return communityScore !== null && column.contains(communityScore);
				}).length,
		),
	);
	const shortAndHighlyRated = backlogEntries.filter(isShortAndHighlyRated).sort(byCommunityScoreDescending);

	const backlogSections = sortedSections(library.sections).filter((section) => section.group === "backlog");

	return {
		totals: addUpBacklog(backlogEntries),
		byLength,
		longest: longestEntries.slice(0, EXAMPLE_COUNT).map((entry) => exampleOf(entry, totalHoursOf(entry) !== null ? formatHours(totalHoursOf(entry) ?? 0) : "length unknown")),
		longestCount: longestEntries.length,
		lengthScoreGrid,
		gridEntries: lengthScoreGrid.flat().reduce((sum, count) => sum + count, 0),
		shortAndHighlyRated: {
			count: shortAndHighlyRated.length,
			examples: shortAndHighlyRated.slice(0, EXAMPLE_COUNT).map((entry) => exampleOf(entry, scoreAndLengthDetail(entry))),
		},
		sections: backlogSections
			.map((section) => ({
				section,
				count: isManualSection(section) ? section.entryIds.filter((entryId) => library.entries[entryId]).length : sectionEntryIds(section, library).length,
			}))
			.sort((larger, smaller) => smaller.count - larger.count),
	};
};
