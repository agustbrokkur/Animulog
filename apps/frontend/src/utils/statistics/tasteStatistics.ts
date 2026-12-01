// utils/statistics/tasteStatistics.ts
// The Statistics Taste tab: what you watch by year aired, genre and studio, and how AniList and you score it.
import { type Animu, type Entry, type Status, STATUS_LABELS } from "@animulog/shared";
import { episodesSeen } from "../episodes";
import {
	airedYearOf,
	average,
	averageCommunityScore,
	byTitle,
	communityScoreOf,
	countBy,
	EXAMPLE_COUNT,
	type ExampleEntry,
	exampleOf,
	formatScore,
	hoursFor,
	share,
} from "./common";

export interface WatchedOfTotal {
	total: number;
	watched: number;
}

export interface YearCoverage extends WatchedOfTotal {
	year: number;
}

export interface DecadeCoverage extends WatchedOfTotal {
	decade: number;
}

/** One genre or studio, measured three ways for the metric switch. */
export interface RankingRow extends WatchedOfTotal {
	label: string;
	/** Hours you've watched of it. */
	hours: number;
}

export type RankingMetric = "count" | "hours" | "share";

export interface ScoreSpreadBucket {
	label: string;
	min: number;
	/** Exclusive; null for the top bucket. */
	max: number | null;
	watchedShare: number;
	backlogShare: number;
	watchedCount: number;
	backlogCount: number;
}

export interface StatusScore {
	status: Status;
	label: string;
	averageScore: number;
	count: number;
}

export interface RatedExample extends ExampleEntry {
	score: number;
}

export interface PersonalScoreStatistics {
	scoredCount: number;
	mean: number;
	standardDeviation: number;
	/** How many entries got each whole score, 1 to 10 (half points round down). */
	distribution: { score: number; count: number }[];
	/** The score you give most, and its share of everything scored. */
	mostUsed: { score: number; share: number };
	/** Where your score and AniList's differ most. */
	disagreements: (ExampleEntry & { difference: number })[];
}

export interface TasteStatistics {
	years: YearCoverage[];
	bestCoveredYear: YearCoverage | null;
	biggestGapYear: YearCoverage | null;
	decades: DecadeCoverage[];
	/** Entries with an air date, the ones the year chart counts. */
	entriesWithAirDate: number;
	genres: RankingRow[];
	studios: RankingRow[];
	scoreSpread: ScoreSpreadBucket[];
	watchedScored: number;
	backlogScored: number;
	backlogHighShare: number;
	watchedHighShare: number;
	statusScores: StatusScore[];
	highestRatedWatched: RatedExample[];
	lowestRatedWatched: RatedExample[];
	personalScores: PersonalScoreStatistics | null;
}

/** The top of a ranking: the most common for "Entries" and "% watched", the most watched for "Hours". */
export const RANKING_LENGTH = 10;

/**
 * The rows to show for a metric, in order. "% watched" ranks only the most common ones, so a genre with two
 * entries, both watched, doesn't top the list at 100%.
 */
export const rankBy = (rows: RankingRow[], metric: RankingMetric): RankingRow[] => {
	const byCount = [...rows].sort((larger, smaller) => smaller.total - larger.total || larger.label.localeCompare(smaller.label));
	if (metric === "count") return byCount.slice(0, RANKING_LENGTH);
	if (metric === "hours") return [...rows].sort((more, fewer) => fewer.hours - more.hours || more.label.localeCompare(fewer.label)).slice(0, RANKING_LENGTH);
	return byCount
		.slice(0, RANKING_LENGTH)
		.sort((higher, lower) => share(lower.watched, lower.total) - share(higher.watched, higher.total) || higher.label.localeCompare(lower.label));
};

const buildRanking = (entries: Entry[], namesOf: (entry: Entry) => string[]): RankingRow[] => {
	const rowsByName = new Map<string, RankingRow>();
	for (const entry of entries) {
		for (const name of namesOf(entry)) {
			const row = rowsByName.get(name) ?? { label: name, total: 0, watched: 0, hours: 0 };
			row.total += 1;
			if (entry.status === "watched") row.watched += 1;
			row.hours += hoursFor(entry, episodesSeen(entry)) ?? 0;
			rowsByName.set(name, row);
		}
	}
	return [...rowsByName.values()];
};

export const genreRanking = (entries: Entry[]): RankingRow[] => buildRanking(entries, (entry) => entry.source?.genres ?? []);
export const studioRanking = (entries: Entry[]): RankingRow[] => buildRanking(entries, (entry) => entry.source?.studios ?? []);

/** Half-point buckets of AniList scores, from "under 5" to "9 and up". */
const SCORE_SPREAD_EDGES = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

const scoreSpreadBuckets = (watchedScores: number[], backlogScores: number[]): ScoreSpreadBucket[] => {
	const bucketBounds = [{ min: 0, max: SCORE_SPREAD_EDGES[0] }, ...SCORE_SPREAD_EDGES.map((edge, edgeIndex) => ({ min: edge, max: SCORE_SPREAD_EDGES[edgeIndex + 1] ?? null }))];
	return bucketBounds.map(({ min, max }) => {
		const inBucket = (score: number) => score >= min && (max === null || score < max);
		const watchedCount = watchedScores.filter(inBucket).length;
		const backlogCount = backlogScores.filter(inBucket).length;
		return {
			label: min === 0 ? "Under 5" : max === null ? `${min}+` : String(min),
			min,
			max,
			watchedCount,
			backlogCount,
			watchedShare: share(watchedCount, watchedScores.length),
			backlogShare: share(backlogCount, backlogScores.length),
		};
	});
};

const STATUS_SCORE_ORDER: Status[] = ["on_hold", "backlog", "watching", "watched", "unsorted", "dropped"];

const ratedExample = (entry: Entry): RatedExample => {
	const airedYear = airedYearOf(entry);
	const score = communityScoreOf(entry) ?? 0;
	return { ...exampleOf(entry, airedYear !== null ? String(airedYear) : ""), score };
};

const computePersonalScores = (entries: Entry[]): PersonalScoreStatistics | null => {
	const scoredEntries = entries.filter((entry): entry is Entry & { score: number } => entry.score !== null);
	if (scoredEntries.length === 0) return null;
	const scores = scoredEntries.map((entry) => entry.score);
	const mean = average(scores) ?? 0;
	const standardDeviation = Math.sqrt(average(scores.map((score) => (score - mean) ** 2)) ?? 0);
	const wholeScoreCounts = countBy(scores.map((score) => Math.max(1, Math.floor(score))));
	const distribution = Array.from({ length: 10 }, (_, scoreIndex) => ({ score: scoreIndex + 1, count: wholeScoreCounts.get(scoreIndex + 1) ?? 0 }));
	const mostUsedEntry = [...countBy(scores).entries()].sort(([higherScore, moreUses], [lowerScore, fewerUses]) => fewerUses - moreUses || lowerScore - higherScore)[0];

	const disagreements = scoredEntries
		.filter((entry) => communityScoreOf(entry) !== null)
		.map((entry) => ({ entry, difference: entry.score - (communityScoreOf(entry) ?? 0) }))
		.sort((larger, smaller) => Math.abs(smaller.difference) - Math.abs(larger.difference) || byTitle(larger.entry, smaller.entry))
		.slice(0, EXAMPLE_COUNT)
		.map(({ entry, difference }) => ({
			...exampleOf(entry, `you ${formatScore(entry.score)} · AniList ${formatScore(communityScoreOf(entry))}`),
			difference,
		}));

	return {
		scoredCount: scoredEntries.length,
		mean,
		standardDeviation,
		distribution,
		mostUsed: { score: mostUsedEntry[0], share: share(mostUsedEntry[1], scores.length) },
		disagreements,
	};
};

export const computeTasteStatistics = (library: Pick<Animu, "entries">): TasteStatistics => {
	const entries = Object.values(library.entries);

	const coverageByYear = new Map<number, YearCoverage>();
	for (const entry of entries) {
		const airedYear = airedYearOf(entry);
		if (airedYear === null) continue;
		const coverage = coverageByYear.get(airedYear) ?? { year: airedYear, total: 0, watched: 0 };
		coverage.total += 1;
		if (entry.status === "watched") coverage.watched += 1;
		coverageByYear.set(airedYear, coverage);
	}
	const years = [...coverageByYear.values()].sort((earlier, later) => earlier.year - later.year);
	const decadesByStart = new Map<number, DecadeCoverage>();
	for (const yearCoverage of years) {
		const decade = Math.floor(yearCoverage.year / 10) * 10;
		const decadeCoverage = decadesByStart.get(decade) ?? { decade, total: 0, watched: 0 };
		decadeCoverage.total += yearCoverage.total;
		decadeCoverage.watched += yearCoverage.watched;
		decadesByStart.set(decade, decadeCoverage);
	}

	const watchedEntries = entries.filter((entry) => entry.status === "watched");
	const backlogEntries = entries.filter((entry) => entry.status === "backlog");
	const scoresOf = (groupEntries: Entry[]) => groupEntries.map(communityScoreOf).filter((score): score is number => score !== null);
	const watchedScores = scoresOf(watchedEntries);
	const backlogScores = scoresOf(backlogEntries);

	const ratedWatched = watchedEntries.filter((entry) => communityScoreOf(entry) !== null);
	const highestFirst = [...ratedWatched].sort((higher, lower) => (communityScoreOf(lower) ?? 0) - (communityScoreOf(higher) ?? 0) || byTitle(higher, lower));
	const lowestFirst = [...ratedWatched].sort((lower, higher) => (communityScoreOf(lower) ?? 0) - (communityScoreOf(higher) ?? 0) || byTitle(lower, higher));

	return {
		years,
		bestCoveredYear: years.reduce<YearCoverage | null>((best, year) => (best === null || year.watched > best.watched ? year : best), null),
		biggestGapYear: years.reduce<YearCoverage | null>(
			(biggest, year) => (biggest === null || year.total - year.watched > biggest.total - biggest.watched ? year : biggest),
			null,
		),
		decades: [...decadesByStart.values()],
		entriesWithAirDate: years.reduce((sum, year) => sum + year.total, 0),
		genres: genreRanking(entries),
		studios: studioRanking(entries),
		scoreSpread: scoreSpreadBuckets(watchedScores, backlogScores),
		watchedScored: watchedScores.length,
		backlogScored: backlogScores.length,
		backlogHighShare: share(backlogScores.filter((score) => score >= 8).length, backlogScores.length),
		watchedHighShare: share(watchedScores.filter((score) => score >= 8).length, watchedScores.length),
		statusScores: STATUS_SCORE_ORDER.map((status) => {
			const statusEntries = entries.filter((entry) => entry.status === status);
			return { status, label: STATUS_LABELS[status], averageScore: averageCommunityScore(statusEntries), count: scoresOf(statusEntries).length };
		})
			.filter((statusScore): statusScore is StatusScore => statusScore.averageScore !== null)
			.sort((higher, lower) => lower.averageScore - higher.averageScore),
		highestRatedWatched: highestFirst.slice(0, EXAMPLE_COUNT).map(ratedExample),
		lowestRatedWatched: lowestFirst.slice(0, EXAMPLE_COUNT).map(ratedExample),
		personalScores: computePersonalScores(entries),
	};
};
