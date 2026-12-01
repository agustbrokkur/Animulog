// utils/statistics/common.ts
// Definitions every Statistics tab shares. Everything is worked out from what the library already stores:
// your own fields and the AniList data saved in each entry's `source`. Nothing is looked up.
import { type Entry, type EntryId, resolveEntry, type Status } from "@animulog/shared";
import { episodesSeen } from "../episodes";

export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
/** "Short" in captions: a single cour or less. */
export const SHORT_SHOW_MAX_EPISODES = 13;
/** How many example entries a card lists under its statistic, when that many exist. */
export const EXAMPLE_COUNT = 10;

/** A length band, by episode count. `maxEpisodes` null means no upper end. */
export interface LengthBand {
	label: string;
	minEpisodes: number;
	maxEpisodes: number | null;
}

export const LENGTH_BANDS: readonly LengthBand[] = [
	{ label: "1–6 episodes", minEpisodes: 1, maxEpisodes: 6 },
	{ label: "7–13 episodes", minEpisodes: 7, maxEpisodes: 13 },
	{ label: "14–26 episodes", minEpisodes: 14, maxEpisodes: 26 },
	{ label: "27–52 episodes", minEpisodes: 27, maxEpisodes: 52 },
	{ label: "53–100 episodes", minEpisodes: 53, maxEpisodes: 100 },
	{ label: "Over 100 episodes", minEpisodes: 101, maxEpisodes: null },
];

export const LONG_BAND_INDEX = LENGTH_BANDS.length - 1;

/** The band an episode count falls in, or null when the count is unknown or 0. */
export const lengthBandIndex = (episodeCount: number | null): number | null => {
	if (episodeCount === null || episodeCount < 1) return null;
	const bandIndex = LENGTH_BANDS.findIndex((band) => episodeCount >= band.minEpisodes && (band.maxEpisodes === null || episodeCount <= band.maxEpisodes));
	return bandIndex === -1 ? null : bandIndex;
};

/** The episode count after any override, or null when unknown. */
export const totalEpisodesOf = (entry: Entry): number | null => resolveEntry(entry).displayTotalEpisodes;

/** AniList's score, 0–10, or null. */
export const communityScoreOf = (entry: Entry): number | null => entry.source?.communityRating ?? null;

/** The year it first aired, from AniList (air dates are calendar days at midnight UTC), or null. */
export const airedYearOf = (entry: Entry): number | null => {
	const airedFrom = entry.source?.airedFrom ?? null;
	return airedFrom === null ? null : new Date(airedFrom).getUTCFullYear();
};

/** Hours for `episodeCount` episodes of the entry, or null when the episode length isn't known. */
export const hoursFor = (entry: Entry, episodeCount: number): number | null => {
	const episodeDuration = entry.source?.episodeDuration ?? null;
	return episodeDuration === null ? null : (episodeCount * episodeDuration) / MINUTES_PER_HOUR;
};

/** Hours of the whole entry, or null when its length or episode count isn't known. */
export const totalHoursOf = (entry: Entry): number | null => {
	const totalEpisodes = totalEpisodesOf(entry);
	return totalEpisodes === null ? null : hoursFor(entry, totalEpisodes);
};

/** Episodes not seen yet, or null when the episode count isn't known. */
export const episodesLeftOf = (entry: Entry): number | null => {
	const totalEpisodes = totalEpisodesOf(entry);
	return totalEpisodes === null ? null : Math.max(0, totalEpisodes - episodesSeen(entry));
};

export const average = (values: number[]): number | null => (values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length);

/** The mean of the AniList scores of `entries` that have one. */
export const averageCommunityScore = (entries: Entry[]): number | null => average(entries.map(communityScoreOf).filter((score): score is number => score !== null));

export const share = (part: number, whole: number): number => (whole === 0 ? 0 : part / whole);

export const sumOf = <Item>(items: Item[], valueOf: (item: Item) => number | null): number => items.reduce((sum, item) => sum + (valueOf(item) ?? 0), 0);

/** An entry listed under a statistic, as an example of what it's about. */
export interface ExampleEntry {
	entryId: EntryId;
	title: string;
	/** e.g. "8.6 on AniList · 24 episodes" */
	detail: string;
}

export const exampleOf = (entry: Entry, detail: string): ExampleEntry => ({ entryId: entry.id, title: resolveEntry(entry).displayTitle, detail });

/** Ties broken by title, so lists keep a stable order. */
export const byTitle = (entry: Entry, otherEntry: Entry): number => resolveEntry(entry).displayTitle.localeCompare(resolveEntry(otherEntry).displayTitle);

/** Highest AniList score first; entries without one last. */
export const byCommunityScoreDescending = (entry: Entry, otherEntry: Entry): number =>
	(communityScoreOf(otherEntry) ?? -1) - (communityScoreOf(entry) ?? -1) || byTitle(entry, otherEntry);

export const formatScore = (score: number | null, digits = 1): string => (score === null ? "—" : score.toFixed(digits));
export const formatEpisodes = (episodeCount: number): string => `${episodeCount.toLocaleString()} ${episodeCount === 1 ? "episode" : "episodes"}`;
export const formatHours = (hours: number): string => `${Math.round(hours).toLocaleString()} h`;
export const formatPercent = (fraction: number): string => `${Math.round(fraction * 100)}%`;

/** "8.6 on AniList · 24 episodes", leaving out what isn't known. */
export const scoreAndLengthDetail = (entry: Entry): string => {
	const totalEpisodes = totalEpisodesOf(entry);
	const communityScore = communityScoreOf(entry);
	return [communityScore !== null ? `${formatScore(communityScore)} on AniList` : null, totalEpisodes !== null ? formatEpisodes(totalEpisodes) : null]
		.filter(Boolean)
		.join(" · ");
};

/** Statuses that mean you've started something, in the order "how it ended" charts stack them. */
export const PAUSED_STATUSES: readonly Status[] = ["watching", "on_hold"];

export const countBy = <Key>(items: Iterable<Key>): Map<Key, number> => {
	const counts = new Map<Key, number>();
	for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
	return counts;
};
