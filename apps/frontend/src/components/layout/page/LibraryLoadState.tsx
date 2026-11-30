// components/layout/page/LibraryLoadState.tsx
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { ActionButton } from "../../entry/EntryDetailBody.styles";
import { EmptyState } from "./EmptyState";

interface LibraryLoadStateProps {
	/** The result of `useAnimu()`. */
	libraryQuery: { isError: boolean; isFetching: boolean; refetch: () => unknown };
}

/**
 * What a page shows while it has no library to show: loading, or couldn't load with a Retry button.
 * Pages render this only when `useAnimu().data` is missing, so an empty library ("No entries yet")
 * is never confused with one that didn't load.
 */
export const LibraryLoadState = ({ libraryQuery }: LibraryLoadStateProps) => {
	const queryClient = useQueryClient();

	if (!libraryQuery.isError) return <EmptyState title="Loading your library…" />;

	// Retries everything that failed, not just the library: when the server was down, Settings failed too
	const retryFailedRequests = () => {
		libraryQuery.refetch();
		queryClient.refetchQueries({ type: "active", predicate: (query) => query.state.status === "error" });
	};

	return (
		<EmptyState
			title="Couldn't load your library"
			hint="The server may not be running. Start it with npm run dev, then try again."
			action={
				<ActionButton onClick={retryFailedRequests} disabled={libraryQuery.isFetching}>
					<RefreshCw size={13} /> {libraryQuery.isFetching ? "Retrying…" : "Retry"}
				</ActionButton>
			}
		/>
	);
};
