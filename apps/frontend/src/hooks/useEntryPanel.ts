// hooks/useEntryPanel.ts
import { createContext, useContext } from "react";
import type { EntryId } from "@animulog/shared";

/** What's open in the side panel. Only the panel reads this, so opening or closing it doesn't re-render the page under it. */
export interface EntryPanelState {
	openEntryId: EntryId | null;
	/** The entries "Surprise me" picked the open entry from, so the panel can offer "Pick again". Null when the panel was opened any other way. */
	randomPickEntryIds: EntryId[] | null;
}

/** Opening and closing the side panel. These never change, so the many cards that use them don't re-render when the panel does. */
export interface EntryPanelActions {
	openPanel: (entryId: EntryId) => void;
	closePanel: () => void;
	/** Opens a random entry from `entryIds`, other than `excludedEntryId` when there's a choice. Does nothing when `entryIds` is empty. */
	openRandomPick: (entryIds: EntryId[], excludedEntryId?: EntryId) => void;
}

// Provided by `EntryPanelProvider` (context/EntryPanelProvider.tsx). Kept apart from it so that file only exports a component, which fast refresh needs.
export const EntryPanelStateContext = createContext<EntryPanelState | null>(null);
export const EntryPanelActionsContext = createContext<EntryPanelActions | null>(null);

export const useEntryPanel = (): EntryPanelActions => {
	const entryPanelActions = useContext(EntryPanelActionsContext);
	if (!entryPanelActions) throw new Error("useEntryPanel must be used within an EntryPanelProvider");
	return entryPanelActions;
};

export const useEntryPanelState = (): EntryPanelState => {
	const entryPanelState = useContext(EntryPanelStateContext);
	if (!entryPanelState) throw new Error("useEntryPanelState must be used within an EntryPanelProvider");
	return entryPanelState;
};
