// context/EntryPanelProvider.tsx
import { useMemo, useState, type ReactNode } from "react";
import type { EntryId } from "@animulog/shared";
import { EntryPanelActionsContext, EntryPanelStateContext, type EntryPanelActions, type EntryPanelState } from "../hooks/useEntryPanel";
import { pickRandomEntryId } from "../utils/pickRandomEntryId";

export const EntryPanelProvider = ({ children }: { children: ReactNode }) => {
	const [openEntryId, setOpenEntryId] = useState<EntryId | null>(null);
	const [randomPickEntryIds, setRandomPickEntryIds] = useState<EntryId[] | null>(null);

	const state = useMemo<EntryPanelState>(() => ({ openEntryId, randomPickEntryIds }), [openEntryId, randomPickEntryIds]);

	// Made once: state setters never change, so neither do these
	const actions = useMemo<EntryPanelActions>(
		() => ({
			openPanel: (entryId: EntryId) => {
				setRandomPickEntryIds(null);
				setOpenEntryId(entryId);
			},
			closePanel: () => {
				setRandomPickEntryIds(null);
				setOpenEntryId(null);
			},
			openRandomPick: (entryIds: EntryId[], excludedEntryId?: EntryId) => {
				const pickedEntryId = pickRandomEntryId(entryIds, excludedEntryId);
				if (pickedEntryId === null) return;
				setRandomPickEntryIds(entryIds);
				setOpenEntryId(pickedEntryId);
			},
		}),
		[],
	);

	return (
		<EntryPanelActionsContext.Provider value={actions}>
			<EntryPanelStateContext.Provider value={state}>{children}</EntryPanelStateContext.Provider>
		</EntryPanelActionsContext.Provider>
	);
};
