// utils/statistics/habitsStatistics.ts
// The Statistics Habits tab: when and what you drop, how shows end by length, where the watch time went,
// rewatches, and, once finish dates exist, when you finish things.
import { type Animu, type Entry } from "@animulog/shared";
import { episodesSeen } from "../episodes";
import { genreRanking } from "./tasteStatistics";
import {
	averageCommunityScore,
	byTitle,
	communityScoreOf,
	EXAMPLE_COUNT,
	type ExampleEntry,
	exampleOf,
	formatHours,
	formatScore,
	hoursFor,
	LENGTH_BANDS,
	lengthBandIndex,
	LONG_BAND_INDEX,
	share,
	SHORT_SHOW_MAX_EPISODES,
	sumOf,
	totalEpisodesOf,
} from "./common";

export interface DropEpisodeColumn {
	/** The episode stopped at; the last column also holds everything later. */
	episode: number;
	/** True for the last column, which counts this episode and every one after it. */
	orLater: boolean;
	count: number;
}

export interface DropScoreBucket {
	label: string;
	min: number | null;
	max: number | null;
	droppedShare: number;
	watchedShare: number;
}

export interface DropRateRow {
	label: string;
	dropped: number;
	/** Watched or dropped: everything that came to an end. */
	decided: number;
	rate: number;
}

export interface EndingsRow {
	bandIndex: number;
	label: string;
	watched: number;
	paused: number;
	dropped: number;
	total: number;
}

export interface WatchTimeRow {
	bandIndex: number;
	label: string;
	entries: number;
	hours: number;
	share: number;
}

export interface FinishActivity {
	finishedCount: number;
	/** The last 12 months, oldest first. */
	months: { label: string; monthStart: number; count: number }[];
	/** Finishes by the year they happened, oldest first. */
	years: { year: number; count: number }[];
	/** Days with at least one finish in the last year, as local date keys ("2026-07-14"). */
	days: Map<string, number>;
	longestStreakDays: number;
}

export interface HabitsStatistics {
	dropped: number;
	droppedWithProgress: number;
	dropEpisodes: DropEpisodeColumn[];
	/** The episode most drops happen at, and how many. */
	commonDropEpisode: { episode: number; count: number } | null;
	/** Drops at episode 3 or earlier. */
	droppedByThirdEpisode: number;
	furthestBeforeDropping: ExampleEntry[];
	dropScores: DropScoreBucket[];
	droppedScored: number;
	watchedScored: number;
	watchedAverageScore: number | null;
	dropsAboveWatchedAverage: number;
	highestRatedDrops: ExampleEntry[];
	dropRates: DropRateRow[];
	endings: EndingsRow[];
	shortDrops: number;
	longPausedOrGoing: number;
	longStarted: number;
	watchTime: WatchTimeRow[];
	watchTimeTotalHours: number;
	longestWatched: ExampleEntry[];
	mostRewatched: ExampleEntry[];
	activity: FinishActivity | null;
}

/** Drop columns run from episode 1 to this one, which also holds every later episode. */
const LAST_DROP_COLUMN = 8;
/** A genre needs this many finished or dropped entries for its drop rate to mean something. */
const MIN_DECIDED_FOR_DROP_RATE = 20;

const DROP_SCORE_BUCKETS: { label: string; min: number | null; max: number | null }[] = [
	{ label: "Under 6.5", min: null, max: 6.5 },
	{ label: "6.5–6.9", min: 6.5, max: 7 },
	{ label: "7–7.4", min: 7, max: 7.5 },
	{ label: "7.5 and up", min: 7.5, max: null },
];

const MONTH_LABEL = new Intl.DateTimeFormat(undefined, { month: "short" });
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

/** A day on your own clock, e.g. "2026-07-14". */
export const localDayKey = (timestamp: number): string => {
	const date = new Date(timestamp);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

/** Finish moments of an entry. Only the first and the latest finish are stored. */
export const finishTimesOf = (entry: Entry): number[] => [
	...new Set([entry.timestamps.firstFinished, entry.timestamps.lastFinished].filter((finishedAt): finishedAt is number => finishedAt !== null)),
];

const computeActivity = (entries: Entry[], now: Date): FinishActivity | null => {
	const finishTimes = entries.flatMap(finishTimesOf);
	if (finishTimes.length === 0) return null;

	const months = Array.from({ length: 12 }, (_, monthOffset) => {
		const monthStart = new Date(now.getFullYear(), now.getMonth() - 11 + monthOffset, 1);
		const nextMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1).getTime();
		return {
			label: `${MONTH_LABEL.format(monthStart)}${monthStart.getMonth() === 0 || monthOffset === 0 ? ` ${monthStart.getFullYear()}` : ""}`,
			monthStart: monthStart.getTime(),
			count: finishTimes.filter((finishedAt) => finishedAt >= monthStart.getTime() && finishedAt < nextMonthStart).length,
		};
	});

	const finishesByYear = new Map<number, number>();
	for (const finishedAt of finishTimes) finishesByYear.set(new Date(finishedAt).getFullYear(), (finishesByYear.get(new Date(finishedAt).getFullYear()) ?? 0) + 1);

	const yearAgo = now.getTime() - 365 * DAY_IN_MILLISECONDS;
	const days = new Map<string, number>();
	for (const finishedAt of finishTimes) {
		if (finishedAt >= yearAgo && finishedAt <= now.getTime()) days.set(localDayKey(finishedAt), (days.get(localDayKey(finishedAt)) ?? 0) + 1);
	}

	// Longest run of consecutive days with a finish, over all time
	const allDayKeys = [...new Set(finishTimes.map(localDayKey))].sort();
	let longestStreakDays = 0;
	let currentStreak = 0;
	let previousDay: Date | null = null;
	for (const dayKey of allDayKeys) {
		const [year, month, day] = dayKey.split("-").map(Number);
		const thisDay = new Date(year, month - 1, day);
		const followsPrevious = previousDay !== null && new Date(previousDay.getFullYear(), previousDay.getMonth(), previousDay.getDate() + 1).getTime() === thisDay.getTime();
		currentStreak = followsPrevious ? currentStreak + 1 : 1;
		longestStreakDays = Math.max(longestStreakDays, currentStreak);
		previousDay = thisDay;
	}

	return {
		finishedCount: finishTimes.length,
		months,
		years: [...finishesByYear.entries()].map(([year, count]) => ({ year, count })).sort((earlier, later) => earlier.year - later.year),
		days,
		longestStreakDays,
	};
};

const inScoreBucket = (score: number, bucket: { min: number | null; max: number | null }) =>
	(bucket.min === null || score >= bucket.min) && (bucket.max === null || score < bucket.max);

export const computeHabitsStatistics = (library: Pick<Animu, "entries">, now = new Date()): HabitsStatistics => {
	const entries = Object.values(library.entries);
	const droppedEntries = entries.filter((entry) => entry.status === "dropped");
	const watchedEntries = entries.filter((entry) => entry.status === "watched");

	// When shows get dropped: the episode stopped at, for drops with progress recorded
	const droppedWithProgress = droppedEntries.filter((entry) => entry.progress !== null && entry.progress > 0);
	const dropEpisodes = Array.from({ length: LAST_DROP_COLUMN }, (_, columnIndex) => {
		const episode = columnIndex + 1;
		const orLater = episode === LAST_DROP_COLUMN;
		return { episode, orLater, count: droppedWithProgress.filter((entry) => (orLater ? (entry.progress ?? 0) >= episode : entry.progress === episode)).length };
	});
	const commonDropColumn = dropEpisodes.reduce<DropEpisodeColumn | null>((most, column) => (most === null || column.count > most.count ? column : most), null);

	// AniList scores of drops, next to what gets watched
	const scoresOf = (groupEntries: Entry[]) => groupEntries.map(communityScoreOf).filter((score): score is number => score !== null);
	const droppedScores = scoresOf(droppedEntries);
	const watchedScores = scoresOf(watchedEntries);
	const watchedAverageScore = averageCommunityScore(watchedEntries);
	const droppedByScore = [...droppedEntries]
		.filter((entry) => communityScoreOf(entry) !== null)
		.sort((higher, lower) => (communityScoreOf(lower) ?? 0) - (communityScoreOf(higher) ?? 0) || byTitle(higher, lower));

	// How shows end, by length: everything started
	const startedEntries = entries.filter((entry) => ["watched", "watching", "on_hold", "dropped"].includes(entry.status));
	const endings = LENGTH_BANDS.map((band, bandIndex) => {
		const bandEntries = startedEntries.filter((entry) => lengthBandIndex(totalEpisodesOf(entry)) === bandIndex);
		const watched = bandEntries.filter((entry) => entry.status === "watched").length;
		const dropped = bandEntries.filter((entry) => entry.status === "dropped").length;
		return { bandIndex, label: band.label, watched, dropped, paused: bandEntries.length - watched - dropped, total: bandEntries.length };
	});
	const shortDrops = droppedEntries.filter((entry) => {
		const totalEpisodes = totalEpisodesOf(entry);
		return totalEpisodes !== null && totalEpisodes <= SHORT_SHOW_MAX_EPISODES;
	}).length;

	// Where the watch time went: watched entries' hours by length
	const watchTimeEntriesByBand = LENGTH_BANDS.map((_band, bandIndex) => watchedEntries.filter((entry) => lengthBandIndex(totalEpisodesOf(entry)) === bandIndex));
	const watchedHoursOf = (entry: Entry) => hoursFor(entry, episodesSeen(entry));
	const watchTimeTotalHours = sumOf(watchTimeEntriesByBand.flat(), watchedHoursOf);
	const watchTime = watchTimeEntriesByBand.map((bandEntries, bandIndex) => {
		const hours = sumOf(bandEntries, watchedHoursOf);
		return { bandIndex, label: LENGTH_BANDS[bandIndex].label, entries: bandEntries.length, hours, share: share(hours, watchTimeTotalHours) };
	});

	const rewatchedEntries = entries
		.filter((entry) => entry.timestamps.finishedCount > 1)
		.sort((more, fewer) => fewer.timestamps.finishedCount - more.timestamps.finishedCount || byTitle(more, fewer));

	return {
		dropped: droppedEntries.length,
		droppedWithProgress: droppedWithProgress.length,
		dropEpisodes,
		commonDropEpisode: commonDropColumn && commonDropColumn.count > 0 ? { episode: commonDropColumn.episode, count: commonDropColumn.count } : null,
		droppedByThirdEpisode: droppedWithProgress.filter((entry) => (entry.progress ?? 0) <= 3).length,
		furthestBeforeDropping: [...droppedWithProgress]
			.sort((further, earlier) => (earlier.progress ?? 0) - (further.progress ?? 0) || byTitle(further, earlier))
			.slice(0, EXAMPLE_COUNT)
			.map((entry) => exampleOf(entry, `episode ${entry.progress} of ${totalEpisodesOf(entry) ?? "?"}`)),
		dropScores: DROP_SCORE_BUCKETS.map((bucket) => ({
			...bucket,
			droppedShare: share(droppedScores.filter((score) => inScoreBucket(score, bucket)).length, droppedScores.length),
			watchedShare: share(watchedScores.filter((score) => inScoreBucket(score, bucket)).length, watchedScores.length),
		})),
		droppedScored: droppedScores.length,
		watchedScored: watchedScores.length,
		watchedAverageScore,
		dropsAboveWatchedAverage: watchedAverageScore === null ? 0 : droppedScores.filter((score) => score > watchedAverageScore).length,
		highestRatedDrops: droppedByScore
			.slice(0, EXAMPLE_COUNT)
			.map((entry) => exampleOf(entry, `${formatScore(communityScoreOf(entry))} on AniList${entry.progress ? ` · stopped at episode ${entry.progress}` : ""}`)),
		dropRates: genreRanking(entries.filter((entry) => entry.status === "watched" || entry.status === "dropped"))
			.map((row) => ({ label: row.label, dropped: row.total - row.watched, decided: row.total, rate: share(row.total - row.watched, row.total) }))
			.filter((row) => row.decided >= MIN_DECIDED_FOR_DROP_RATE)
			.sort((higher, lower) => lower.rate - higher.rate || higher.label.localeCompare(lower.label)),
		endings,
		shortDrops,
		longPausedOrGoing: endings[LONG_BAND_INDEX].paused,
		longStarted: endings[LONG_BAND_INDEX].total,
		watchTime,
		watchTimeTotalHours,
		longestWatched: [...watchTimeEntriesByBand[LONG_BAND_INDEX]]
			.sort((longer, shorter) => (watchedHoursOf(shorter) ?? 0) - (watchedHoursOf(longer) ?? 0))
			.slice(0, EXAMPLE_COUNT)
			.map((entry) => exampleOf(entry, formatHours(watchedHoursOf(entry) ?? 0))),
		mostRewatched: rewatchedEntries.slice(0, EXAMPLE_COUNT).map((entry) => exampleOf(entry, `finished ${entry.timestamps.finishedCount} times`)),
		activity: computeActivity(entries, now),
	};
};
