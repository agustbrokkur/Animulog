import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applyEntrySource, cancelBatchJob, getBatchJob, searchSources, startBatchFetch } from "../services/sourceService";
import type { EntrySource } from "@animulog/shared";

/** Search results barely change, and every AniList request counts against its rate limit. */
const SOURCE_SEARCH_CACHE_MS = 10 * 60 * 1000;

/**
 * `enabled` lets the caller gate the request behind a debounce/minimum-length check.
 * Results are reused for 10 minutes, also after the picker closes (`gcTime`), so reopening it
 * for the same title doesn't search AniList again.
 */
export const useSourceSearch = (query: string, enabled: boolean) => {
	return useQuery({
		queryKey: ["sourceSearch", query],
		queryFn: () => searchSources(query),
		enabled,
		staleTime: SOURCE_SEARCH_CACHE_MS,
		gcTime: SOURCE_SEARCH_CACHE_MS,
	});
};

export const useApplyEntrySource = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entryId, source }: { entryId: string; source: EntrySource }) => applyEntrySource(entryId, source),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

export const useStartBatchFetch = () => {
	return useMutation({
		mutationFn: ({ mode, entryIds = null }: { mode: "all" | "missing"; entryIds?: string[] | null }) => startBatchFetch(mode, entryIds),
	});
};

/**
 * Polls every second while the job is running, stops once it settles. Callers should invalidate `["animu"]`
 * themselves when `jobStatus` leaves `"running"` — batch writes happen server-side outside any mutation.
 * Jobs live in server memory only, so a dev-server restart (or process restart generally) makes a jobId
 * permanently 404 — `retry: false` avoids hammering that with retries that can never succeed.
 * The server also forgets a job an hour after it finishes, so a finished job isn't refetched when the
 * window regains focus: it can't change any more, and the refetch would report it as lost.
 */
export const useBatchJob = (jobId: string | null) => {
	return useQuery({
		queryKey: ["sourceBatchJob", jobId],
		queryFn: () => getBatchJob(jobId as string),
		enabled: jobId != null,
		// Stops polling once the job is lost (an error): the last data would otherwise still say "running"
		refetchInterval: (query) => (query.state.status !== "error" && query.state.data?.jobStatus === "running" ? 1000 : false),
		refetchOnWindowFocus: false,
		retry: false,
	});
};

export const useCancelBatchJob = () => {
	return useMutation({
		mutationFn: (jobId: string) => cancelBatchJob(jobId),
	});
};
