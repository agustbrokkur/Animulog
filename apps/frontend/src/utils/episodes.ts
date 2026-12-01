// utils/episodes.ts
import { type Entry, resolveEntry } from "@animulog/shared";

/**
 * Episodes of an entry you've seen: its progress, or, when progress was never set on something finished, all of
 * its episodes. Most finished entries were added already watched, with no progress, and would otherwise count as 0
 * (and a watched film would show "0 / 1").
 */
export const episodesSeen = (entry: Entry): number => {
	if (entry.progress !== null) return entry.progress;
	return entry.timestamps.finishedCount > 0 ? (resolveEntry(entry).displayTotalEpisodes ?? 0) : 0;
};
