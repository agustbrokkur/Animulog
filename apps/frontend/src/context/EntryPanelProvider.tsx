// context/EntryPanelProvider.tsx
import { useMemo, useState, type ReactNode } from "react";
import type { EntryId } from "@animulog/shared";
import { EntryPanelContext, type EntryPanelContextValue } from "../hooks/useEntryPanel";

export const EntryPanelProvider = ({ children }: { children: ReactNode }) => {
	const [openEntryId, setOpenEntryId] = useState<EntryId | null>(null);

	const value = useMemo<EntryPanelContextValue>(
		() => ({
			openEntryId,
			openPanel: (entryId: EntryId) => setOpenEntryId(entryId),
			closePanel: () => setOpenEntryId(null),
		}),
		[openEntryId],
	);

	return <EntryPanelContext.Provider value={value}>{children}</EntryPanelContext.Provider>;
};
