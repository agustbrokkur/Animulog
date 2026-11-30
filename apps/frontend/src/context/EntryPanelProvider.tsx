// context/EntryPanelProvider.tsx
import { useMemo, useState, type ReactNode } from "react";
import type { EntryId } from "@animulog/shared";
import { EntryPanelContext, type EntryPanelContextValue } from "../hooks/useEntryPanel";
import { pickRandomEntryId } from "../utils/pickRandomEntryId";

export const EntryPanelProvider = ({ children }: { children: ReactNode }) => {
	const [openEntryId, setOpenEntryId] = useState<EntryId | null>(null);
	const [randomPickEntryIds, setRandomPickEntryIds] = useState<EntryId[] | null>(null);

	const value = useMemo<EntryPanelContextValue>(
		() => ({
			openEntryId,
			openPanel: (entryId: EntryId) => {
				setRandomPickEntryIds(null);
				setOpenEntryId(entryId);
			},
			closePanel: () => {
				setRandomPickEntryIds(null);
				setOpenEntryId(null);
			},
			randomPickEntryIds,
			openRandomPick: (entryIds: EntryId[], excludedEntryId?: EntryId) => {
				const pickedEntryId = pickRandomEntryId(entryIds, excludedEntryId);
				if (pickedEntryId === null) return;
				setRandomPickEntryIds(entryIds);
				setOpenEntryId(pickedEntryId);
			},
		}),
		[openEntryId, randomPickEntryIds],
	);

	return <EntryPanelContext.Provider value={value}>{children}</EntryPanelContext.Provider>;
};
