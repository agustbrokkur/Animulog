// components/franchise/FranchiseAnilistFinds.tsx
// What AniList links to a franchise that isn't in it, looked up only when asked for.
import { useMemo, useState } from "react";
import styled from "styled-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, Library, Plus, RefreshCw, Star } from "lucide-react";
import {
	ANILIST_FRANCHISE_RELATION_TYPES,
	ANILIST_RELATION_TYPE_LABELS,
	type Animu,
	type Entry,
	type EntryId,
	type FranchiseAnilistFind,
	MEDIA_TYPE_LABELS,
	MEDIA_TYPES,
	type MediaType,
	mediaTypeForAnilistFormat,
	resolveEntry,
	STATUS_LABELS,
	toEntrySource,
} from "@animulog/shared";
import { useCreateEntry } from "../../hooks/useAnime";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { findFranchiseOnAnilist } from "../../services/sourceService";
import { formatScore } from "../../utils/statistics/common";
import { SelectMenu, type SelectOption } from "../layout/entry/SelectMenu";
import { CoverArt } from "../ui/CoverArt";
import { ExpandableSynopsis } from "./ExpandableSynopsis";

const Wrap = styled.div`
	display: flex;
	flex-direction: column;
	gap: 12px;
	margin-top: 20px;
`;

const Header = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px 16px;
`;

const Heading = styled.h3`
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: var(--font-size-md);
	font-weight: 600;
`;

const Note = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const Button = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 7px 12px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	background: var(--bg-3);
	color: var(--text);
	font: inherit;
	font-size: var(--font-size-sm);
	font-weight: 600;
	white-space: nowrap;
	cursor: pointer;

	&:hover:enabled {
		border-color: var(--border-bright);
		background: var(--bg-4);
	}

	&:disabled {
		color: var(--text-dim);
		cursor: default;
	}
`;

const Results = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(520px, 100%), 1fr));
	gap: 10px;
`;

const Result = styled.div`
	display: grid;
	grid-template-columns: 120px minmax(0, 1fr);
	gap: 16px;
	padding: 12px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);

	@media (max-width: 480px) {
		grid-template-columns: 88px minmax(0, 1fr);
		gap: 12px;
	}
`;

const Cover = styled.div`
	align-self: start;
	width: 100%;
	aspect-ratio: 2 / 3;
	border-radius: var(--radius);
	overflow: hidden;
	background: var(--bg-3);
`;

const Text = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
`;

const Title = styled.span`
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	font-size: var(--font-size-md);
	font-weight: 600;
	line-height: 1.3;
`;

const Meta = styled.span`
	display: flex;
	flex-wrap: wrap;
	gap: 2px 10px;
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const Footer = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px 12px;
	margin-top: auto;
	padding-top: 8px;
`;

const LibraryNote = styled.button`
	padding: 0;
	border: none;
	background: none;
	font: inherit;
	font-size: var(--font-size-xs);
	color: var(--color-accent);
	text-align: left;
	cursor: pointer;

	&:hover {
		text-decoration: underline;
	}
`;

const Controls = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
`;

const ShownCount = styled.span`
	margin-left: auto;
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const ClearFiltersButton = styled(LibraryNote)`
	font-size: var(--font-size-sm);
`;

const ANILIST_FORMAT_LABELS: Record<string, string> = {
	TV: "TV",
	TV_SHORT: "TV short",
	MOVIE: "Film",
	SPECIAL: "Special",
	OVA: "OVA",
	ONA: "ONA",
	MUSIC: "Music video",
};

const ALL = "all";
type LibraryFilter = typeof ALL | "notInLibrary" | "inLibrary";
type FindSort = "closest" | "oldest" | "newest" | "rating" | "episodes" | "title";

const FIND_SORT_OPTIONS: SelectOption<FindSort>[] = [
	{ id: "closest", label: "Closest link first" },
	{ id: "oldest", label: "Oldest first" },
	{ id: "newest", label: "Newest first" },
	{ id: "rating", label: "Highest rated" },
	{ id: "episodes", label: "Most episodes" },
	{ id: "title", label: "Title A–Z" },
];

const findTitle = (find: FranchiseAnilistFind) => find.candidate.englishTitle || find.candidate.japaneseTitle;
const findMediaType = (find: FranchiseAnilistFind): MediaType => mediaTypeForAnilistFormat(find.candidate.format) ?? "other";

/** Compares two possibly-missing numbers, larger first or smaller first, always putting a missing one last. */
const compareKnownFirst = (firstValue: number | null, secondValue: number | null, largerFirst: boolean) => {
	if (firstValue === null || secondValue === null) return (firstValue === null ? 1 : 0) - (secondValue === null ? 1 : 0);
	return largerFirst ? secondValue - firstValue : firstValue - secondValue;
};

const FIND_COMPARATORS: Record<FindSort, (firstFind: FranchiseAnilistFind, secondFind: FranchiseAnilistFind) => number> = {
	closest: (firstFind, secondFind) => firstFind.step - secondFind.step,
	oldest: (firstFind, secondFind) => compareKnownFirst(firstFind.candidate.airedFrom, secondFind.candidate.airedFrom, false),
	newest: (firstFind, secondFind) => compareKnownFirst(firstFind.candidate.airedFrom, secondFind.candidate.airedFrom, true),
	rating: (firstFind, secondFind) => compareKnownFirst(firstFind.candidate.communityRating, secondFind.candidate.communityRating, true),
	episodes: (firstFind, secondFind) => compareKnownFirst(firstFind.candidate.totalEpisodes, secondFind.candidate.totalEpisodes, true),
	title: (firstFind, secondFind) => findTitle(firstFind).localeCompare(findTitle(secondFind)),
};

/** "All …" followed by each value the finds have, in `order`, with how many finds have it. */
const filterOptions = <Value extends string>(
	allLabel: string,
	values: Value[],
	order: readonly Value[],
	labelOf: (value: Value) => string,
): SelectOption<Value | typeof ALL>[] => {
	const countsByValue = new Map<Value, number>();
	for (const value of values) countsByValue.set(value, (countsByValue.get(value) ?? 0) + 1);
	const presentValues = [...countsByValue.keys()].sort((firstValue, secondValue) => {
		const firstIndex = order.indexOf(firstValue);
		const secondIndex = order.indexOf(secondValue);
		return (firstIndex === -1 ? order.length : firstIndex) - (secondIndex === -1 ? order.length : secondIndex);
	});
	return [
		{ id: ALL, label: allLabel },
		...presentValues.map((value) => ({
			id: value,
			label: `${labelOf(value)} (${countsByValue.get(value)})`,
		})),
	];
};

interface FranchiseAnilistFindsProps {
	library: Animu;
	/** The franchise's entries. Their AniList ids are where the search starts. */
	memberIds: EntryId[];
	title: string;
	onAddEntries: (entryIds: EntryId[]) => void;
}

/**
 * Searches AniList for what's linked to the franchise but missing from it: sequels, prequels, side stories,
 * spin-offs, alternative versions and recaps. Each can be added; one not in the library is created first.
 */
export const FranchiseAnilistFinds = ({ library, memberIds, title, onAddEntries }: FranchiseAnilistFindsProps) => {
	const queryClient = useQueryClient();
	const { openPanel } = useEntryPanel();
	const { mutate: createEntry } = useCreateEntry();
	const [addingIds, setAddingIds] = useState<Set<string>>(new Set());

	const memberAnilistIds = useMemo(
		() =>
			memberIds
				.map((memberId) => library.entries[memberId]?.source)
				.filter((source) => source?.provider === "anilist")
				.map((source) => source?.externalId ?? ""),
		[memberIds, library.entries],
	);
	// Kept per franchise (by its first entry), so the results are still there after adding saves a suggestion
	const queryKey = ["franchiseAnilistFinds", memberIds[0]];
	const [requested, setRequested] = useState(() => queryClient.getQueryData(queryKey) !== undefined);
	const findsQuery = useQuery({
		queryKey,
		queryFn: () => findFranchiseOnAnilist(memberAnilistIds),
		enabled: requested && memberAnilistIds.length > 0,
		staleTime: Infinity,
		retry: false,
	});

	const libraryEntryByAnilistId = useMemo(() => {
		const entriesByAnilistId = new Map<string, Entry>();
		for (const entry of Object.values(library.entries)) if (entry.source?.provider === "anilist") entriesByAnilistId.set(entry.source.externalId, entry);
		return entriesByAnilistId;
	}, [library.entries]);
	// Already in the franchise, maybe added from this list: not missing any more
	const missingFinds = (findsQuery.data ?? []).filter((find) => {
		const libraryEntry = libraryEntryByAnilistId.get(find.candidate.externalId);
		return !libraryEntry || !memberIds.includes(libraryEntry.id);
	});

	const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaType | typeof ALL>(ALL);
	const [relationFilter, setRelationFilter] = useState<string>(ALL);
	const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>(ALL);
	const [findSort, setFindSort] = useState<FindSort>("closest");

	const mediaTypeOptions = filterOptions("All types", missingFinds.map(findMediaType), MEDIA_TYPES, (mediaType) => MEDIA_TYPE_LABELS[mediaType]);
	const relationOptions = filterOptions(
		"All relations",
		missingFinds.map((find) => find.relationType),
		ANILIST_FRANCHISE_RELATION_TYPES,
		(relationType) => ANILIST_RELATION_TYPE_LABELS[relationType] ?? "Related",
	);
	const isInLibrary = (find: FranchiseAnilistFind) => libraryEntryByAnilistId.has(find.candidate.externalId);
	const inLibraryCount = missingFinds.filter(isInLibrary).length;
	const notInLibraryCount = missingFinds.length - inLibraryCount;
	const libraryOptions: SelectOption<LibraryFilter>[] = [
		{ id: ALL, label: "In library or not" },
		{ id: "notInLibrary", label: `Not in library (${notInLibraryCount})` },
		{ id: "inLibrary", label: `In library (${inLibraryCount})` },
	];
	// A filter shows only when it can narrow the list: the finds differ in it. One that can't any more
	// (adding the last find of a kind) stops filtering, so it never hides finds without its menu showing.
	const showsMediaTypeFilter = mediaTypeOptions.length > 2;
	const showsRelationFilter = relationOptions.length > 2;
	const showsLibraryFilter = inLibraryCount > 0 && notInLibraryCount > 0;
	const activeMediaTypeFilter = showsMediaTypeFilter && mediaTypeOptions.some((option) => option.id === mediaTypeFilter) ? mediaTypeFilter : ALL;
	const activeRelationFilter = showsRelationFilter && relationOptions.some((option) => option.id === relationFilter) ? relationFilter : ALL;
	const activeLibraryFilter = showsLibraryFilter ? libraryFilter : ALL;
	const isFiltered = activeMediaTypeFilter !== ALL || activeRelationFilter !== ALL || activeLibraryFilter !== ALL;

	const shownFinds = missingFinds
		.filter(
			(find) =>
				(activeMediaTypeFilter === ALL || findMediaType(find) === activeMediaTypeFilter) &&
				(activeRelationFilter === ALL || find.relationType === activeRelationFilter) &&
				(activeLibraryFilter === ALL || isInLibrary(find) === (activeLibraryFilter === "inLibrary")),
		)
		.sort((firstFind, secondFind) => FIND_COMPARATORS[findSort](firstFind, secondFind) || firstFind.step - secondFind.step);

	const clearFilters = () => {
		setMediaTypeFilter(ALL);
		setRelationFilter(ALL);
		setLibraryFilter(ALL);
	};

	const titleOfAnilistId = (anilistId: string) => {
		const libraryEntry = libraryEntryByAnilistId.get(anilistId);
		if (libraryEntry) return resolveEntry(libraryEntry).displayTitle;
		const find = findsQuery.data?.find((otherFind) => otherFind.candidate.externalId === anilistId);
		return find?.candidate.englishTitle || find?.candidate.japaneseTitle || "another entry";
	};

	const addFind = (find: FranchiseAnilistFind) => {
		const libraryEntry = libraryEntryByAnilistId.get(find.candidate.externalId);
		if (libraryEntry) {
			onAddEntries([libraryEntry.id]);
			return;
		}
		const anilistId = find.candidate.externalId;
		setAddingIds((current) => new Set(current).add(anilistId));
		// Created with the AniList data already matched, in the status Settings gives new entries
		createEntry(
			{
				title: find.candidate.englishTitle || find.candidate.japaneseTitle,
				mediaType: mediaTypeForAnilistFormat(find.candidate.format) ?? "tv",
				favorite: false,
				note: null,
				score: null,
				progress: null,
				coverOverride: null,
				totalEpisodesOverride: null,
				tags: [],
				source: toEntrySource(find.candidate),
			},
			{
				onSuccess: (entryId) => onAddEntries([entryId]),
				onSettled: () =>
					setAddingIds((current) => {
						const remaining = new Set(current);
						remaining.delete(anilistId);
						return remaining;
					}),
			},
		);
	};

	return (
		<Wrap aria-labelledby="franchise-anilist-heading">
			<Header>
				<div>
					<Heading id="franchise-anilist-heading">
						<Globe size={16} /> Missing from {title} on AniList
					</Heading>
					<Note>Sequels, prequels, side stories, spin-offs, alternative versions and recaps AniList links to this franchise.</Note>
				</div>
				{memberAnilistIds.length > 0 &&
					(requested ? (
						<Button type="button" onClick={() => findsQuery.refetch()} disabled={findsQuery.isFetching}>
							<RefreshCw size={14} /> Search again
						</Button>
					) : (
						<Button type="button" onClick={() => setRequested(true)}>
							<Globe size={14} /> Find on AniList
						</Button>
					))}
			</Header>

			{memberAnilistIds.length === 0 ? (
				<Note>None of this franchise's entries has AniList data to search from.</Note>
			) : findsQuery.isFetching ? (
				<Note aria-live="polite">Looking through AniList… This takes a few seconds, since requests are spaced out to stay under its limit.</Note>
			) : findsQuery.isError ? (
				<Note aria-live="polite">AniList couldn't be reached. Try again in a moment.</Note>
			) : findsQuery.data ? (
				missingFinds.length === 0 ? (
					<Note aria-live="polite">Nothing missing: everything AniList links to this franchise is in it.</Note>
				) : (
					<>
						{missingFinds.length > 1 && (
							<Controls>
								{showsMediaTypeFilter && <SelectMenu label="Type" options={mediaTypeOptions} selectedId={activeMediaTypeFilter} onSelect={setMediaTypeFilter} />}
								{showsRelationFilter && <SelectMenu label="Relation" options={relationOptions} selectedId={activeRelationFilter} onSelect={setRelationFilter} />}
								{showsLibraryFilter && <SelectMenu label="In your library" options={libraryOptions} selectedId={activeLibraryFilter} onSelect={setLibraryFilter} />}
								<SelectMenu label="Sort" options={FIND_SORT_OPTIONS} selectedId={findSort} onSelect={setFindSort} />
								<ShownCount aria-live="polite">{isFiltered ? `${shownFinds.length} of ${missingFinds.length} shown` : `${missingFinds.length} missing`}</ShownCount>
							</Controls>
						)}
						{shownFinds.length === 0 ? (
							<Note>
								Nothing missing matches these filters.{" "}
								<ClearFiltersButton type="button" onClick={clearFilters}>
									Clear filters
								</ClearFiltersButton>
							</Note>
						) : (
							<Results role="list" aria-label="Missing from this franchise">
								{shownFinds.map((find) => {
									const { candidate } = find;
									const displayTitle = candidate.englishTitle || candidate.japaneseTitle;
									const libraryEntry = libraryEntryByAnilistId.get(candidate.externalId);
									const airedYear = candidate.airedFrom !== null ? new Date(candidate.airedFrom).getUTCFullYear() : null;
									return (
										<Result key={candidate.externalId} role="listitem">
											<Cover>
												<CoverArt src={candidate.coverUrl} title={displayTitle} />
											</Cover>
											<Text>
												<Title title={displayTitle}>{displayTitle}</Title>
												<Meta>
													<span>
														{ANILIST_RELATION_TYPE_LABELS[find.relationType] ?? "Related"} of {titleOfAnilistId(find.linkedFromAnilistId)}
													</span>
												</Meta>
												<Meta>
													{candidate.format && <span>{ANILIST_FORMAT_LABELS[candidate.format] ?? candidate.format}</span>}
													{airedYear !== null && <span>{airedYear}</span>}
													{candidate.totalEpisodes !== null && <span>{candidate.totalEpisodes === 1 ? "1 episode" : `${candidate.totalEpisodes} episodes`}</span>}
													{candidate.communityRating !== null && (
														<span>
															<Star size={11} fill="var(--color-gold)" color="var(--color-gold)" /> {formatScore(candidate.communityRating)}
														</span>
													)}
												</Meta>
												{candidate.synopsis && <ExpandableSynopsis synopsis={candidate.synopsis} />}
												<Footer>
													{libraryEntry ? (
														<LibraryNote type="button" onClick={() => openPanel(libraryEntry.id)}>
															In your library · {STATUS_LABELS[libraryEntry.status]}
														</LibraryNote>
													) : (
														<span />
													)}
													<Button
														type="button"
														disabled={addingIds.has(candidate.externalId)}
														onClick={() => addFind(find)}
														title={libraryEntry ? `Add it to ${title}` : `Add it to your library and to ${title}`}
													>
														{libraryEntry ? <Plus size={14} /> : <Library size={14} />}
														{libraryEntry ? "Add" : "Add to library"}
													</Button>
												</Footer>
											</Text>
										</Result>
									);
								})}
							</Results>
						)}
					</>
				)
			) : null}
		</Wrap>
	);
};
