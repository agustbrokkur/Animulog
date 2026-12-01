// utils/statistics/yearStatistics.ts
// The Statistics Years tab. "Aired in" groups the library by the year each anime first aired (AniList data already
// saved on each entry). "Watched in" is a year in review built from the finish dates saved when you mark something
// Watched. Per-episode watch dates aren't stored, so nothing here is per day or per week of episodes.
import { type Entry, MEDIA_TYPE_LABELS, MEDIA_TYPES, type MediaType } from "@animulog/shared";
import { episodesSeen } from "../episodes";
import { genreRanking, type RankingRow, studioRanking } from "./tasteStatistics";
import { finishTimesOf, localDayKey } from "./habitsStatistics";
import {
	airedYearOf,
	averageCommunityScore,
	byCommunityScoreDescending,
	EXAMPLE_COUNT,
	type ExampleEntry,
	exampleOf,
	episodesLeftOf,
	hoursFor,
	scoreAndLengthDetail,
	share,
	SHORT_SHOW_MAX_EPISODES,
	sumOf,
	totalEpisodesOf,
} from "./common";
import { addUpWatchTime, NOT_DONE_STATUSES } from "./overviewStatistics";

// ---- Aired in ----

export interface AiredYearSummary {
	year: number;
	total: number;
	watched: number;
}

export interface SeasonCoverage {
	name: string;
	months: string;
	firstMonthIndex: number;
	lastMonthIndex: number;
	total: number;
	watched: number;
}

export interface AiredYearDetail extends AiredYearSummary {
	/** Watched share of the whole library, to compare the year against. */
	libraryWatchedShare: number;
	/** 1 for the year with the most entries. */
	sizeRank: number;
	typeCounts: { mediaType: MediaType; label: string; count: number }[];
	inBacklog: number;
	hoursWatched: number;
	seasons: SeasonCoverage[];
	topGenres: RankingRow[];
	topStudios: RankingRow[];
	left: {
		/** Not watched or dropped yet. */
		count: number;
		episodes: number;
		hours: number;
		shortCount: number;
		averageScore: number | null;
		watchedAverageScore: number | null;
		bestRated: ExampleEntry[];
	};
}

const SEASONS = [
	{ name: "Winter", months: "Jan–Mar", firstMonthIndex: 0, lastMonthIndex: 2 },
	{ name: "Spring", months: "Apr–Jun", firstMonthIndex: 3, lastMonthIndex: 5 },
	{ name: "Summer", months: "Jul–Sep", firstMonthIndex: 6, lastMonthIndex: 8 },
	{ name: "Fall", months: "Oct–Dec", firstMonthIndex: 9, lastMonthIndex: 11 },
];

export const YEAR_RANKING_LENGTH = 5;

/** Every year something in the library first aired, newest first. */
export const airedYearSummaries = (entries: Entry[]): AiredYearSummary[] => {
	const summaries = new Map<number, AiredYearSummary>();
	for (const entry of entries) {
		const airedYear = airedYearOf(entry);
		if (airedYear === null) continue;
		const summary = summaries.get(airedYear) ?? { year: airedYear, total: 0, watched: 0 };
		summary.total += 1;
		if (entry.status === "watched") summary.watched += 1;
		summaries.set(airedYear, summary);
	}
	return [...summaries.values()].sort((newer, older) => older.year - newer.year);
};

export const computeAiredYear = (entries: Entry[], year: number): AiredYearDetail | null => {
	const summaries = airedYearSummaries(entries);
	const summary = summaries.find((yearSummary) => yearSummary.year === year);
	if (!summary) return null;

	const yearEntries = entries.filter((entry) => airedYearOf(entry) === year);
	const watchedEntries = yearEntries.filter((entry) => entry.status === "watched");
	const leftEntries = yearEntries.filter((entry) => NOT_DONE_STATUSES.includes(entry.status));
	const byWatchedThenTotal = (rows: RankingRow[]) =>
		[...rows]
			.sort((larger, smaller) => smaller.total - larger.total || smaller.watched - larger.watched || larger.label.localeCompare(smaller.label))
			.slice(0, YEAR_RANKING_LENGTH);

	return {
		...summary,
		libraryWatchedShare: share(entries.filter((entry) => entry.status === "watched").length, entries.length),
		sizeRank: [...summaries].sort((larger, smaller) => smaller.total - larger.total || larger.year - smaller.year).findIndex((yearSummary) => yearSummary.year === year) + 1,
		typeCounts: MEDIA_TYPES.map((mediaType) => ({
			mediaType,
			label: MEDIA_TYPE_LABELS[mediaType],
			count: yearEntries.filter((entry) => entry.mediaType === mediaType).length,
		})).filter((typeCount) => typeCount.count > 0),
		inBacklog: yearEntries.filter((entry) => entry.status === "backlog").length,
		hoursWatched: addUpWatchTime(yearEntries).hours,
		seasons: SEASONS.map((season) => {
			const seasonEntries = yearEntries.filter((entry) => {
				const airedMonth = new Date(entry.source?.airedFrom ?? 0).getUTCMonth();
				return airedMonth >= season.firstMonthIndex && airedMonth <= season.lastMonthIndex;
			});
			return { ...season, total: seasonEntries.length, watched: seasonEntries.filter((entry) => entry.status === "watched").length };
		}),
		topGenres: byWatchedThenTotal(genreRanking(yearEntries)),
		topStudios: byWatchedThenTotal(studioRanking(yearEntries)),
		left: {
			count: leftEntries.length,
			episodes: sumOf(leftEntries, episodesLeftOf),
			hours: sumOf(leftEntries, (entry) => hoursFor(entry, episodesLeftOf(entry) ?? 0)),
			shortCount: leftEntries.filter((entry) => {
				const totalEpisodes = totalEpisodesOf(entry);
				return totalEpisodes !== null && totalEpisodes <= SHORT_SHOW_MAX_EPISODES;
			}).length,
			averageScore: averageCommunityScore(leftEntries),
			watchedAverageScore: averageCommunityScore(watchedEntries),
			bestRated: [...leftEntries]
				.sort(byCommunityScoreDescending)
				.slice(0, EXAMPLE_COUNT)
				.map((entry) => exampleOf(entry, scoreAndLengthDetail(entry))),
		},
	};
};

// ---- Watched in ----

/** Moments in a year, by your own clock: something finished late on 31 December counts in that year. */
const localYearOf = (timestamp: number): number => new Date(timestamp).getFullYear();
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export interface StartToFinishBucket {
	label: string;
	count: number;
}

export interface WatchedYearDetail {
	year: number;
	/** Entries finished at least once in the year. */
	finished: number;
	/** The same for the year before, to compare against. */
	finishedYearBefore: number;
	started: number;
	episodes: number;
	hours: number;
	/** Finished in the year when it had been finished before. */
	rewatched: number;
	dropped: number;
	/** Finishes per month, January first, with the year before's. */
	months: { label: string; count: number; countYearBefore: number }[];
	/** Days with a finish, as local date keys ("2027-07-14"). */
	days: Map<string, number>;
	startToFinish: StartToFinishBucket[];
	/** Finishes per weekday, Monday first. */
	weekdays: { label: string; count: number }[];
	/** Finished entries that first aired that year, against ones from earlier. */
	newThatYear: number;
	fromEarlier: number;
	/** Genres of the year's finishes, with their share then and their share of everything watched. */
	genres: { label: string; count: number; yearShare: number; allTimeShare: number }[];
	averageScore: number | null;
	firstFinished: ExampleEntry | null;
	lastFinished: ExampleEntry | null;
}

/** The years anything was finished in, newest first. */
export const yearsWithFinishes = (entries: Entry[]): number[] => [...new Set(entries.flatMap(finishTimesOf).map(localYearOf))].sort((newer, older) => older - newer);

const finishesInYear = (entries: Entry[], year: number) =>
	entries.flatMap((entry) =>
		finishTimesOf(entry)
			.filter((finishedAt) => localYearOf(finishedAt) === year)
			.map((finishedAt) => ({ entry, finishedAt })),
	);

const MONTH_INITIALS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const START_TO_FINISH_BUCKETS: { label: string; maxDays: number | null }[] = [
	{ label: "Same day", maxDays: 0 },
	{ label: "1–7 days", maxDays: 7 },
	{ label: "1–4 weeks", maxDays: 28 },
	{ label: "1–3 months", maxDays: 91 },
	{ label: "Longer", maxDays: null },
];

export const computeWatchedYear = (entries: Entry[], year: number): WatchedYearDetail => {
	const finishes = finishesInYear(entries, year);
	const finishesYearBefore = finishesInYear(entries, year - 1);
	const finishedEntries = [...new Set(finishes.map((finish) => finish.entry))];
	const latestFinishOf = new Map(finishedEntries.map((entry) => [entry.id, Math.max(...finishes.filter((finish) => finish.entry === entry).map((finish) => finish.finishedAt))]));

	const days = new Map<string, number>();
	for (const { finishedAt } of finishes) days.set(localDayKey(finishedAt), (days.get(localDayKey(finishedAt)) ?? 0) + 1);

	const startToFinishDays = finishedEntries
		.filter((entry) => entry.timestamps.lastStarted !== null && entry.timestamps.lastStarted <= (latestFinishOf.get(entry.id) ?? 0))
		.map((entry) => Math.floor(((latestFinishOf.get(entry.id) ?? 0) - (entry.timestamps.lastStarted ?? 0)) / DAY_IN_MILLISECONDS));

	const watchedEverEntries = entries.filter((entry) => entry.status === "watched" || entry.timestamps.finishedCount > 0);
	const allTimeGenres = genreRanking(watchedEverEntries);
	const yearGenres = genreRanking(finishedEntries)
		.sort((larger, smaller) => smaller.total - larger.total || larger.label.localeCompare(smaller.label))
		.slice(0, YEAR_RANKING_LENGTH);

	const sortedFinishes = [...finishes].sort((earlier, later) => earlier.finishedAt - later.finishedAt);
	const finishExample = (finish: (typeof finishes)[number] | undefined) =>
		finish ? exampleOf(finish.entry, new Date(finish.finishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })) : null;

	return {
		year,
		finished: finishedEntries.length,
		finishedYearBefore: new Set(finishesYearBefore.map((finish) => finish.entry)).size,
		started: entries.filter((entry) => [entry.timestamps.firstStarted, entry.timestamps.lastStarted].some((startedAt) => startedAt !== null && localYearOf(startedAt) === year))
			.length,
		episodes: sumOf(finishedEntries, episodesSeen),
		hours: addUpWatchTime(finishedEntries).hours,
		rewatched: finishedEntries.filter((entry) => {
			const firstFinished = entry.timestamps.firstFinished;
			return entry.timestamps.finishedCount > 1 && firstFinished !== null && (latestFinishOf.get(entry.id) ?? 0) > firstFinished;
		}).length,
		dropped: entries.filter((entry) => entry.timestamps.lastDropped !== null && localYearOf(entry.timestamps.lastDropped) === year).length,
		months: MONTH_INITIALS.map((label, monthIndex) => ({
			label,
			count: finishes.filter((finish) => new Date(finish.finishedAt).getMonth() === monthIndex).length,
			countYearBefore: finishesYearBefore.filter((finish) => new Date(finish.finishedAt).getMonth() === monthIndex).length,
		})),
		days,
		startToFinish: START_TO_FINISH_BUCKETS.map((bucket, bucketIndex) => {
			const previousMax = bucketIndex === 0 ? -1 : (START_TO_FINISH_BUCKETS[bucketIndex - 1].maxDays ?? 0);
			return { label: bucket.label, count: startToFinishDays.filter((dayCount) => dayCount > previousMax && (bucket.maxDays === null || dayCount <= bucket.maxDays)).length };
		}),
		weekdays: WEEKDAY_LABELS.map((label, weekdayIndex) => ({
			label,
			count: finishes.filter((finish) => (new Date(finish.finishedAt).getDay() + 6) % 7 === weekdayIndex).length,
		})),
		newThatYear: finishedEntries.filter((entry) => airedYearOf(entry) === year).length,
		fromEarlier: finishedEntries.filter((entry) => {
			const airedYear = airedYearOf(entry);
			return airedYear !== null && airedYear < year;
		}).length,
		genres: yearGenres.map((row) => ({
			label: row.label,
			count: row.total,
			yearShare: share(row.total, finishedEntries.length),
			allTimeShare: share(allTimeGenres.find((allTimeRow) => allTimeRow.label === row.label)?.total ?? 0, watchedEverEntries.length),
		})),
		averageScore: (() => {
			const scores = finishedEntries.map((entry) => entry.score).filter((score): score is number => score !== null);
			return scores.length === 0 ? null : scores.reduce((sum, score) => sum + score, 0) / scores.length;
		})(),
		firstFinished: finishExample(sortedFinishes[0]),
		lastFinished: finishExample(sortedFinishes.at(-1)),
	};
};
