// context/EntryPanelProvider.tsx
import { useMemo, useState, type ReactNode } from "react";
import { EntryPanelContext, type EntryPanelContextValue } from "../hooks/useEntryPanel";

export const EntryPanelProvider = ({ children }: { children: ReactNode }) => {
	const [openEntryId, setOpenEntryId] = useState<string | null>(null);

	const value = useMemo<EntryPanelContextValue>(
		() => ({
			openEntryId,
			openPanel: (entryId: string) => setOpenEntryId(entryId),
			closePanel: () => setOpenEntryId(null),
		}),
		[openEntryId],
	);

	return <EntryPanelContext.Provider value={value}>{children}</EntryPanelContext.Provider>;
};
