// hooks/useEpisodeShortcuts.ts
import type { Entry } from "@animulog/shared";
import { progressAfterStep, useAdjustEntryProgress } from "./useAnime";
import { useShortcut, type ShortcutContext } from "./useShortcut";
import { episodesSeen } from "../utils/episodes";

/** `+` and `-` step the entry's episodes, like its episode stepper. A step that changes nothing (already at 0 or the total) sends nothing. */
export const useEpisodeShortcuts = (entry: Entry, context: ShortcutContext) => {
	const { mutate: adjustProgress } = useAdjustEntryProgress();

	const stepEpisodes = (delta: number) => {
		if (progressAfterStep(entry, delta) === episodesSeen(entry)) return;
		adjustProgress({ entry, delta });
	};

	useShortcut("nextEpisode", () => stepEpisodes(1), { context });
	useShortcut("previousEpisode", () => stepEpisodes(-1), { context });
};
