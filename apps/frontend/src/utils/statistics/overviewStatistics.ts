// utils/statistics/overviewStatistics.ts
// The Statistics Overview tab: headline numbers, the status and type split, what's in progress,
// sequels waiting, what more statistics need, and library housekeeping.
import { type Animu, type Entry, MEDIA_TYPE_LABELS, MEDIA_TYPES, type MediaType, resolveEntry, type Status, STATUS_LABELS, STATUSES } from "@animulog/shared";
import { episodesSeen } from "../episodes";
import { sequelsOfWatchedIds } from "../applyEntryFilters";
import {
	averageCommunityScore,
	byCommunityScoreDescending,
	byTitle,
	EXAMPLE_COUNT,
	type ExampleEntry,
	exampleOf,
	formatEpisodes,
	formatHours,
	hoursFor,
	HOURS_PER_DAY,
	scoreAndLengthDetail,
	SHORT_SHOW_MAX_EPISODES,
	sumOf,
	totalEpisodesOf,
	totalHoursOf,
	episodesLeftOf,
} from "./common";

export interface WatchTotals {
	episodes: number;
	hours: number;
	/** Entries counted in `episodes` whose episode length isn't known, so `hours` leaves them out. */
	entriesWithoutDuration: number;
}

/** Episodes and hours you've seen of `entries` (see `episodesSeen`). */
export const addUpWatchTime = (entries: Entry[]): WatchTotals => {
	let episodes = 0;
	let hours = 0;
	let entriesWithoutDuration = 0;
	for (const entry of entries) {
		const episodeCount = episodesSeen(entry);
		if (episodeCount === 0) continue;
		episodes += episodeCount;
		const entryHours = hoursFor(entry, episodeCount);
		if (entryHours === null) entriesWithoutDuration += 1;
		else hours += entryHours;
	}
	return { episodes, hours, entriesWithoutDuration };
};

export interface BacklogTotals {
	entries: number;
	/** Total episodes of the backlog entries whose episode count is known. */
	episodes: number;
	hours: number;
	/** Backlog entries with no episode count, left out of `episodes` and `hours`. */
	entriesWithoutLength: number;
}

export const addUpBacklog = (backlogEntries: Entry[]): BacklogTotals => ({
	entries: backlogEntries.length,
	episodes: sumOf(backlogEntries, totalEpisodesOf),
	hours: sumOf(backlogEntries, totalHoursOf),
	entriesWithoutLength: backlogEntries.filter((entry) => totalEpisodesOf(entry) === null).length,
});

export interface BreakdownSegment<Key extends string> {
	key: Key;
	label: string;
	count: number;
}

export type InProgressBucketKey = "notStarted" | "underQuarter" | "furtherAlong" | "allSeen" | "unknownLength";

export interface InProgressBucket {
	key: InProgressBucketKey;
	label: string;
	count: number;
	episodesLeft: number;
}

export interface InProgressStatistics {
	total: number;
	watching: number;
	onHold: number;
	buckets: InProgressBucket[];
	hoursLeft: number;
	/** The entry with the most hours left, when it alone is a large part of `hoursLeft`. */
	largestShare: { title: string; hours: number } | null;
	/** Started but not finished, furthest along first. */
	furthestAlong: ExampleEntry[];
}

export interface SequelsWaitingStatistics {
	count: number;
	episodes: number;
	hours: number;
	shortCount: number;
	averageScore: number | null;
	backlogAverageScore: number | null;
	highestRated: ExampleEntry[];
}

export interface HousekeepingStatistics {
	unsorted: number;
	withoutAniList: number;
	/** Pairs (or larger groups) of entries matched to the same AniList entry. */
	sharedMatchGroups: Entry[][];
	/** Watching or on hold, with every episode seen. */
	seenButNotMarked: Entry[];
	tagsUsed: number;
}

export interface UnlockStatistics {
	scored: number;
	finishDates: number;
	favorites: number;
	rewatched: number;
	franchises: number;
}

export interface OverviewStatistics {
	totalEntries: number;
	withAniList: number;
	watched: WatchTotals;
	finishedCount: number;
	backlog: BacklogTotals;
	statusBreakdown: BreakdownSegment<Status>[];
	typeBreakdown: BreakdownSegment<MediaType>[];
	inProgress: InProgressStatistics;
	sequelsWaiting: SequelsWaitingStatistics;
	unlocks: UnlockStatistics;
	housekeeping: HousekeepingStatistics;
}

/** Statuses of a sequel that's still to watch: everything but finished or given up. */
export const NOT_DONE_STATUSES: readonly Status[] = ["unsorted", "backlog", "watching", "on_hold"];

const STATUS_BAR_ORDER: readonly Status[] = ["watched", "backlog", "unsorted", "dropped", "on_hold", "watching"];

const IN_PROGRESS_LABELS: Record<InProgressBucketKey, string> = {
	notStarted: "Not started",
	underQuarter: "Under a quarter in",
	furtherAlong: "A quarter or more in",
	allSeen: "Every episode seen",
	unknownLength: "Length unknown",
};

const inProgressBucketOf = (entry: Entry): InProgressBucketKey => {
	const seen = episodesSeen(entry);
	const totalEpisodes = totalEpisodesOf(entry);
	if (seen === 0) return "notStarted";
	if (totalEpisodes === null) return "unknownLength";
	if (seen >= totalEpisodes) return "allSeen";
	return seen / totalEpisodes < 0.25 ? "underQuarter" : "furtherAlong";
};

/** One entry is called out by name when it's at least this share of the hours left. */
const LARGEST_SHARE_CALLOUT = 0.3;

const computeInProgress = (entries: Entry[]): InProgressStatistics => {
	const inProgressEntries = entries.filter((entry) => entry.status === "watching" || entry.status === "on_hold");
	const bucketOrder: InProgressBucketKey[] = ["notStarted", "underQuarter", "furtherAlong", "allSeen", "unknownLength"];
	const buckets = bucketOrder
		.map((bucketKey) => {
			const bucketEntries = inProgressEntries.filter((entry) => inProgressBucketOf(entry) === bucketKey);
			return { key: bucketKey, label: IN_PROGRESS_LABELS[bucketKey], count: bucketEntries.length, episodesLeft: sumOf(bucketEntries, episodesLeftOf) };
		})
		// "Length unknown" only shows up when something is in it
		.filter((bucket) => bucket.key !== "unknownLength" || bucket.count > 0);

	const hoursLeftByEntry = inProgressEntries.map((entry) => ({ entry, hours: hoursFor(entry, episodesLeftOf(entry) ?? 0) ?? 0 }));
	const hoursLeft = sumOf(hoursLeftByEntry, (entryHours) => entryHours.hours);
	const mostHoursLeft = hoursLeftByEntry.reduce<(typeof hoursLeftByEntry)[number] | null>(
		(most, entryHours) => (most === null || entryHours.hours > most.hours ? entryHours : most),
		null,
	);

	const furthestAlong = inProgressEntries
		.filter((entry) => inProgressBucketOf(entry) === "underQuarter" || inProgressBucketOf(entry) === "furtherAlong")
		.map((entry) => ({ entry, fraction: episodesSeen(entry) / (totalEpisodesOf(entry) ?? 1) }))
		.sort((further, behind) => behind.fraction - further.fraction || byTitle(further.entry, behind.entry))
		.slice(0, EXAMPLE_COUNT)
		.map(({ entry }) => exampleOf(entry, `${episodesSeen(entry)} of ${totalEpisodesOf(entry)}`));

	return {
		total: inProgressEntries.length,
		watching: inProgressEntries.filter((entry) => entry.status === "watching").length,
		onHold: inProgressEntries.filter((entry) => entry.status === "on_hold").length,
		buckets,
		hoursLeft,
		largestShare:
			mostHoursLeft && hoursLeft > 0 && mostHoursLeft.hours / hoursLeft >= LARGEST_SHARE_CALLOUT
				? { title: resolveEntry(mostHoursLeft.entry).displayTitle, hours: mostHoursLeft.hours }
				: null,
		furthestAlong,
	};
};

const computeSequelsWaiting = (library: Pick<Animu, "entries" | "relations">, backlogEntries: Entry[]): SequelsWaitingStatistics => {
	const sequelIds = sequelsOfWatchedIds(library);
	const waitingSequels = [...sequelIds].map((entryId) => library.entries[entryId]).filter((entry) => NOT_DONE_STATUSES.includes(entry.status));
	return {
		count: waitingSequels.length,
		episodes: sumOf(waitingSequels, totalEpisodesOf),
		hours: sumOf(waitingSequels, totalHoursOf),
		shortCount: waitingSequels.filter((entry) => {
			const totalEpisodes = totalEpisodesOf(entry);
			return totalEpisodes !== null && totalEpisodes <= SHORT_SHOW_MAX_EPISODES;
		}).length,
		averageScore: averageCommunityScore(waitingSequels),
		backlogAverageScore: averageCommunityScore(backlogEntries),
		highestRated: [...waitingSequels]
			.sort(byCommunityScoreDescending)
			.slice(0, EXAMPLE_COUNT)
			.map((entry) => exampleOf(entry, scoreAndLengthDetail(entry))),
	};
};

/** Entries matched to the same AniList anime: duplicates, or a later season matched to its first. */
export const sharedMatchGroups = (entries: Entry[]): Entry[][] => {
	const entriesByMatch = new Map<string, Entry[]>();
	for (const entry of entries) {
		if (entry.source?.provider !== "anilist") continue;
		entriesByMatch.set(entry.source.externalId, [...(entriesByMatch.get(entry.source.externalId) ?? []), entry]);
	}
	return [...entriesByMatch.values()].filter((matchedEntries) => matchedEntries.length > 1).map((matchedEntries) => [...matchedEntries].sort(byTitle));
};

export const isSeenButNotMarked = (entry: Entry): boolean => {
	const totalEpisodes = totalEpisodesOf(entry);
	return (entry.status === "watching" || entry.status === "on_hold") && totalEpisodes !== null && totalEpisodes > 0 && episodesSeen(entry) >= totalEpisodes;
};

export const computeOverviewStatistics = (library: Pick<Animu, "entries" | "relations" | "franchises">): OverviewStatistics => {
	const entries = Object.values(library.entries);
	const backlogEntries = entries.filter((entry) => entry.status === "backlog");
	const statusCounts = new Map<Status, number>(STATUSES.map((status) => [status, 0]));
	const typeCounts = new Map<MediaType, number>(MEDIA_TYPES.map((mediaType) => [mediaType, 0]));
	for (const entry of entries) {
		statusCounts.set(entry.status, (statusCounts.get(entry.status) ?? 0) + 1);
		typeCounts.set(entry.mediaType, (typeCounts.get(entry.mediaType) ?? 0) + 1);
	}

	return {
		totalEntries: entries.length,
		withAniList: entries.filter((entry) => entry.source?.provider === "anilist").length,
		watched: addUpWatchTime(entries),
		finishedCount: statusCounts.get("watched") ?? 0,
		backlog: addUpBacklog(backlogEntries),
		statusBreakdown: STATUS_BAR_ORDER.map((status) => ({ key: status, label: STATUS_LABELS[status], count: statusCounts.get(status) ?? 0 })).filter(
			(segment) => segment.count > 0,
		),
		typeBreakdown: MEDIA_TYPES.map((mediaType) => ({ key: mediaType, label: MEDIA_TYPE_LABELS[mediaType], count: typeCounts.get(mediaType) ?? 0 }))
			.filter((segment) => segment.count > 0)
			.sort((larger, smaller) => smaller.count - larger.count),
		inProgress: computeInProgress(entries),
		sequelsWaiting: computeSequelsWaiting(library, backlogEntries),
		unlocks: {
			scored: entries.filter((entry) => entry.score !== null).length,
			finishDates: entries.filter((entry) => entry.timestamps.lastFinished !== null).length,
			favorites: entries.filter((entry) => entry.favorite).length,
			rewatched: entries.filter((entry) => entry.timestamps.finishedCount > 1).length,
			franchises: Object.keys(library.franchises).length,
		},
		housekeeping: {
			unsorted: statusCounts.get("unsorted") ?? 0,
			withoutAniList: entries.filter((entry) => entry.source?.provider !== "anilist").length,
			sharedMatchGroups: sharedMatchGroups(entries),
			seenButNotMarked: entries.filter(isSeenButNotMarked),
			tagsUsed: new Set(entries.flatMap((entry) => entry.tags)).size,
		},
	};
};

export const daysFromHours = (hours: number): number => hours / HOURS_PER_DAY;

/** "1,558 episodes · 615 h" */
export const episodesAndHours = (episodes: number, hours: number): string => `${formatEpisodes(episodes)} · ${formatHours(hours)}`;
