// utils/computeStatistics.ts
import { type Entry, type Franchise, isManualSection, MEDIA_TYPE_LABELS, MEDIA_TYPES, needsSourceFetch, resolveEntry, type Section, sortedSections, STATUS_LABELS, STATUSES } from "@animulog/shared";
import { STATUS_COLORS } from "../types/status";
import { MEDIA_TYPE_COLORS } from "../types/mediaType";
import { GROUP_COLOR_VARS } from "../types/groupType";

export interface StatBreakdownSlice {
	key: string;
	label: string;
	count: number;
	color: string;
}

export interface ActivityMonth {
	month: string; // "2026-07"
	label: string; // "Jul 2026"
	added: number;
	finished: number;
}

export interface RankedCount {
	label: string;
	count: number;
	color?: string;
}

export interface RatingBucket {
	rating: number;
	count: number;
}

export interface Statistics {
	totalEntries: number;
	/** Episodes seen, counted by `episodesSeen`. */
	totalEpisodesWatched: number;
	/** Hours spent on the episodes in `totalEpisodesWatched`, for the entries whose episode length is known. */
	hoursWatched: number;
	/** Entries with episodes seen but no episode length, so `hoursWatched` leaves them out. */
	entriesWithoutDuration: number;
	averageRating: number | null;
	favoritesCount: number;
	ratedCount: number;
	genreCount: number;
	studioCount: number;
	totalRewatches: number;
	metadataCoverage: number; // 0-100, % of entries with fetched source data (legacy placeholders don't count)
	statusBreakdown: StatBreakdownSlice[];
	mediaTypeBreakdown: StatBreakdownSlice[];
	sectionBreakdown: RankedCount[];
	activityOverTime: ActivityMonth[];
	topGenres: RankedCount[];
	topStudios: RankedCount[];
	topFranchises: RankedCount[];
	topRewatches: RankedCount[];
	ratingDistribution: RatingBucket[];
}

const MONTH_LABEL = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });
const ACTIVITY_MONTHS = 12;

const monthKey = (timestamp: number): string => {
	const d = new Date(timestamp);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export const topN = (counts: Map<string, number>, n: number): RankedCount[] => {
	return Array.from(counts.entries())
		.sort((a, b) => b[1] - a[1])
		.slice(0, n)
		.map(([label, count]) => ({ label, count }));
};

/** Your stored franchises, largest first, counting only entries that still exist. Ties keep alphabetical order. */
const rankFranchises = (franchises: Franchise[], entriesById: Record<string, Entry>, limit: number): RankedCount[] =>
	franchises
		.map((franchise) => ({ label: franchise.title, count: franchise.entryIds.filter((entryId) => entriesById[entryId] !== undefined).length }))
		.filter((rankedFranchise) => rankedFranchise.count > 0)
		.sort((larger, smaller) => smaller.count - larger.count || larger.label.localeCompare(smaller.label))
		.slice(0, limit);

/**
 * Episodes of an entry you've seen: its progress, or, when progress was never set on something finished, all of
 * its episodes. Most finished entries were added already watched, with no progress, and would otherwise count as 0.
 */
export const episodesSeen = (entry: Entry): number => {
	if (entry.progress !== null) return entry.progress;
	return entry.timestamps.finishedCount > 0 ? (resolveEntry(entry).displayTotalEpisodes ?? 0) : 0;
};

const MINUTES_PER_HOUR = 60;

export interface WatchTime {
	/** Episodes seen, counted by `episodesSeen`. */
	episodesWatched: number;
	/** Hours spent on those episodes, for the entries whose episode length is known. */
	hoursWatched: number;
	/** Entries with episodes seen but no episode length, so `hoursWatched` leaves them out. */
	entriesWithoutDuration: number;
}

export const addUpWatchTime = (entries: Entry[]): WatchTime => {
	let episodesWatched = 0;
	let minutesWatched = 0;
	let entriesWithoutDuration = 0;
	for (const entry of entries) {
		const episodeCount = episodesSeen(entry);
		if (episodeCount === 0) continue;
		episodesWatched += episodeCount;
		const episodeDuration = entry.source?.episodeDuration ?? null;
		if (episodeDuration === null) entriesWithoutDuration += 1;
		else minutesWatched += episodeCount * episodeDuration;
	}
	return { episodesWatched, hoursWatched: minutesWatched / MINUTES_PER_HOUR, entriesWithoutDuration };
};

/** How many of `entries` have each genre and each studio. */
export const countGenresAndStudios = (entries: Entry[]): { genreCounts: Map<string, number>; studioCounts: Map<string, number> } => {
	const genreCounts = new Map<string, number>();
	const studioCounts = new Map<string, number>();
	for (const entry of entries) {
		for (const genre of entry.source?.genres ?? []) genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
		for (const studio of entry.source?.studios ?? []) studioCounts.set(studio, (studioCounts.get(studio) ?? 0) + 1);
	}
	return { genreCounts, studioCounts };
};

export const computeStatistics = (entriesById: Record<string, Entry>, sectionsById: Record<string, Section>, franchisesById: Record<string, Franchise>): Statistics => {
	const entries = Object.values(entriesById);
	const sections = sortedSections(sectionsById);
	const totalEntries = entries.length;
	const { episodesWatched: totalEpisodesWatched, hoursWatched, entriesWithoutDuration } = addUpWatchTime(entries);
	const favoritesCount = entries.filter((e) => e.favorite).length;

	const ratedEntries = entries.filter((e): e is Entry & { score: number } => e.score != null);
	const averageRating = ratedEntries.length > 0 ? ratedEntries.reduce((sum, e) => sum + e.score, 0) / ratedEntries.length : null;

	const statusCounts = new Map(STATUSES.map((status) => [status, 0]));
	for (const entry of entries) {
		statusCounts.set(entry.status, (statusCounts.get(entry.status) ?? 0) + 1);
	}
	const statusBreakdown: StatBreakdownSlice[] = STATUSES.map((status) => ({
		key: status,
		label: STATUS_LABELS[status],
		count: statusCounts.get(status) ?? 0,
		color: STATUS_COLORS[status],
	}));

	const mediaTypeCounts = new Map(MEDIA_TYPES.map((type) => [type, 0]));
	for (const entry of entries) {
		mediaTypeCounts.set(entry.mediaType, (mediaTypeCounts.get(entry.mediaType) ?? 0) + 1);
	}
	const mediaTypeBreakdown: StatBreakdownSlice[] = MEDIA_TYPES.map((type) => ({
		key: type,
		label: MEDIA_TYPE_LABELS[type],
		count: mediaTypeCounts.get(type) ?? 0,
		color: MEDIA_TYPE_COLORS[type],
	}));

	const months: ActivityMonth[] = [];
	const now = new Date();
	for (let i = ACTIVITY_MONTHS - 1; i >= 0; i--) {
		const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
		const key = monthKey(d.getTime());
		months.push({ month: key, label: MONTH_LABEL.format(d), added: 0, finished: 0 });
	}
	const monthIndex = new Map(months.map((m, i) => [m.month, i]));
	for (const entry of entries) {
		const addedIdx = monthIndex.get(monthKey(entry.timestamps.added));
		if (addedIdx != null) months[addedIdx].added += 1;

		if (entry.timestamps.lastFinished != null) {
			const finishedIdx = monthIndex.get(monthKey(entry.timestamps.lastFinished));
			if (finishedIdx != null) months[finishedIdx].finished += 1;
		}
	}

	const { genreCounts, studioCounts } = countGenresAndStudios(entries);

	// Manual sections only, so each entry is counted once; a smart section's entries are counted in the manual section that holds them
	const sectionBreakdown: RankedCount[] = sections
		.filter(isManualSection)
		.sort((larger, smaller) => smaller.entryIds.length - larger.entryIds.length)
		.map((section) => ({ label: section.label, count: section.entryIds.length, color: GROUP_COLOR_VARS[section.group] }));

	const topFranchises = rankFranchises(Object.values(franchisesById), entriesById, 8);

	const rewatchCounts = new Map<string, number>();
	let totalRewatches = 0;
	for (const entry of entries) {
		const rewatches = Math.max(0, entry.timestamps.finishedCount - 1);
		if (rewatches > 0) rewatchCounts.set(resolveEntry(entry).displayTitle, rewatches);
		totalRewatches += rewatches;
	}
	const topRewatches = topN(rewatchCounts, 8);

	// A "legacy" source is a placeholder left by the migration, not fetched data
	const sourcedCount = entries.filter((entry) => !needsSourceFetch(entry)).length;
	const metadataCoverage = totalEntries > 0 ? Math.round((sourcedCount / totalEntries) * 100) : 0;

	const ratingCounts = new Map<number, number>();
	for (const entry of ratedEntries) {
		const bucket = Math.round(entry.score);
		ratingCounts.set(bucket, (ratingCounts.get(bucket) ?? 0) + 1);
	}
	const ratingDistribution: RatingBucket[] = Array.from({ length: 10 }, (_, i) => i + 1).map((rating) => ({
		rating,
		count: ratingCounts.get(rating) ?? 0,
	}));

	return {
		totalEntries,
		totalEpisodesWatched,
		hoursWatched,
		entriesWithoutDuration,
		averageRating,
		favoritesCount,
		ratedCount: ratedEntries.length,
		genreCount: genreCounts.size,
		studioCount: studioCounts.size,
		totalRewatches,
		metadataCoverage,
		statusBreakdown,
		mediaTypeBreakdown,
		sectionBreakdown,
		activityOverTime: months,
		topGenres: topN(genreCounts, 8),
		topStudios: topN(studioCounts, 8),
		topFranchises,
		topRewatches,
		ratingDistribution,
	};
};
