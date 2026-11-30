// utils/yearInReview.ts
import { type Entry, type EntryId, resolveEntry } from "@animulog/shared";
import { addUpWatchTime, countGenresAndStudios, type RankedCount, topN, type WatchTime } from "./computeStatistics";

/** An entry as the year in review lists it. `finishedAt` is its latest finish in the year. */
export interface YearInReviewEntry {
	entryId: EntryId;
	title: string;
	finishedAt: number;
	score: number | null;
}

export interface YearInReview extends WatchTime {
	year: number;
	/** Entries finished at least once in the year; an entry finished twice in the year counts once. */
	finishedCount: number;
	topGenres: RankedCount[];
	topStudios: RankedCount[];
	/** The best-scored finished entries, unscored ones left out. */
	highestRated: YearInReviewEntry[];
	firstFinished: YearInReviewEntry | null;
	lastFinished: YearInReviewEntry | null;
}

const RANKING_LENGTH = 8;
const HIGHEST_RATED_LENGTH = 5;

/**
 * The year of a moment on your own clock, like the started/finished date filters (B16):
 * something finished late on 31 December counts in that year wherever you are.
 */
const localYear = (timestamp: number): number => new Date(timestamp).getFullYear();

/**
 * An entry's finish times in `year`. Only the first and the latest finish are stored, so a finish
 * between those two (a middle rewatch) is unknown.
 */
const finishTimesInYear = (entry: Entry, year: number): number[] =>
	[entry.timestamps.firstFinished, entry.timestamps.lastFinished].filter((finishedAt): finishedAt is number => finishedAt != null && localYear(finishedAt) === year);

/** The years anything was finished in, newest first. */
export const yearsWithFinishes = (entries: Entry[]): number[] => {
	const finishYears = new Set<number>();
	for (const entry of entries) {
		for (const finishedAt of [entry.timestamps.firstFinished, entry.timestamps.lastFinished]) {
			if (finishedAt != null) finishYears.add(localYear(finishedAt));
		}
	}
	return [...finishYears].sort((newer, older) => older - newer);
};

export const computeYearInReview = (entries: Entry[], year: number): YearInReview => {
	const finishedInYear: { entry: Entry; listed: YearInReviewEntry; earliestFinishInYear: number }[] = [];
	for (const entry of entries) {
		const finishTimes = finishTimesInYear(entry, year);
		if (finishTimes.length === 0) continue;
		finishedInYear.push({
			entry,
			listed: { entryId: entry.id, title: resolveEntry(entry).displayTitle, finishedAt: Math.max(...finishTimes), score: entry.score },
			earliestFinishInYear: Math.min(...finishTimes),
		});
	}

	const finishedEntries = finishedInYear.map((finished) => finished.entry);
	const { genreCounts, studioCounts } = countGenresAndStudios(finishedEntries);

	const highestRated = finishedInYear
		.map((finished) => finished.listed)
		.filter((listed) => listed.score != null)
		.sort((higher, lower) => (lower.score ?? 0) - (higher.score ?? 0) || higher.title.localeCompare(lower.title))
		.slice(0, HIGHEST_RATED_LENGTH);

	const earliest = finishedInYear.reduce<(typeof finishedInYear)[number] | null>(
		(earliestSoFar, finished) => (earliestSoFar === null || finished.earliestFinishInYear < earliestSoFar.earliestFinishInYear ? finished : earliestSoFar),
		null,
	);
	const latest = finishedInYear.reduce<(typeof finishedInYear)[number] | null>(
		(latestSoFar, finished) => (latestSoFar === null || finished.listed.finishedAt > latestSoFar.listed.finishedAt ? finished : latestSoFar),
		null,
	);

	return {
		year,
		finishedCount: finishedInYear.length,
		...addUpWatchTime(finishedEntries),
		topGenres: topN(genreCounts, RANKING_LENGTH),
		topStudios: topN(studioCounts, RANKING_LENGTH),
		highestRated,
		firstFinished: earliest && { ...earliest.listed, finishedAt: earliest.earliestFinishInYear },
		lastFinished: latest?.listed ?? null,
	};
};
