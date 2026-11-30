// hooks/useEntryPanel.ts
import { createContext, useContext } from "react";
import type { EntryId } from "@animulog/shared";

export interface EntryPanelContextValue {
	openEntryId: EntryId | null;
	openPanel: (entryId: EntryId) => void;
	closePanel: () => void;
	/** The entries "Surprise me" picked the open entry from, so the panel can offer "Pick again". Null when the panel was opened any other way. */
	randomPickEntryIds: EntryId[] | null;
	/** Opens a random entry from `entryIds`, other than `excludedEntryId` when there's a choice. Does nothing when `entryIds` is empty. */
	openRandomPick: (entryIds: EntryId[], excludedEntryId?: EntryId) => void;
}

/** Provided by `EntryPanelProvider` (context/EntryPanelProvider.tsx). Kept apart from it so that file only exports a component, which fast refresh needs. */
export const EntryPanelContext = createContext<EntryPanelContextValue | null>(null);

export const useEntryPanel = (): EntryPanelContextValue => {
	const entryPanel = useContext(EntryPanelContext);
	if (!entryPanel) throw new Error("useEntryPanel must be used within an EntryPanelProvider");
	return entryPanel;
};
