import { useId, useState } from "react";
import styled from "styled-components";
import { Search, Star, X } from "lucide-react";
import { FormDialog } from "../ui/FormDialog";
import { EditRow, EditLabel, Input } from "./EntryDetailBody.styles";
import { MediaTypeMenu } from "../layout/entry/MediaTypeMenu";
import { StatusMenu } from "../layout/entry/StatusMenu";
import { SourceMatchPicker } from "../source/SourceMatchPicker";
import { useCreateEntry } from "../../hooks/useAnime";
import { useSettings } from "../../hooks/useSettings";
import { type EntryId, type MediaType, mediaTypeForAnilistFormat, type SourceCandidate, type Status, toEntrySource } from "@animulog/shared";

const FavoriteToggle = styled.button<{ $active: boolean }>`
	display: flex;
	align-items: center;
	gap: 6px;
	width: fit-content;
	padding: 8px 14px;
	border-radius: var(--radius);
	font-size: var(--font-size-sm);
	font-weight: 600;
	font-family: inherit;
	border: 1px solid ${({ $active }) => ($active ? "var(--color-accent)" : "var(--border)")};
	background: ${({ $active }) => ($active ? "color-mix(in srgb, var(--color-accent) 15%, transparent)" : "var(--bg-2)")};
	color: ${({ $active }) => ($active ? "var(--color-accent)" : "var(--text-dim)")};
	cursor: pointer;
	transition:
		border-color 150ms,
		background 150ms,
		color 150ms;

	&:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
`;

const TitleRow = styled.div`
	display: flex;
	gap: 8px;
`;

const FindButton = styled.button`
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 0 14px;
	flex-shrink: 0;
	border-radius: var(--radius);
	font-size: var(--font-size-sm);
	font-weight: 600;
	font-family: inherit;
	border: 1px solid var(--border);
	background: var(--bg-2);
	color: var(--text-dim);
	cursor: pointer;
	transition:
		border-color 150ms,
		color 150ms;

	&:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
`;

const MatchCard = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 8px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: var(--bg-2);
`;

const MatchCover = styled.img`
	width: 32px;
	aspect-ratio: 2 / 3;
	object-fit: cover;
	border-radius: var(--radius-sm);
	flex-shrink: 0;
`;

const MatchInfo = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
	flex: 1;
	min-width: 0;
`;

const MatchTitle = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const MatchMeta = styled.span`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const RemoveMatchButton = styled.button`
	display: flex;
	padding: 6px;
	border: none;
	border-radius: var(--radius);
	background: none;
	color: var(--text-dim);
	cursor: pointer;

	&:hover {
		background: var(--bg-4);
		color: var(--text);
	}
`;

/** "TV · 2023 · 28 eps", leaving out what AniList doesn't know. */
const describeCandidate = (candidate: SourceCandidate): string => {
	const details = [
		candidate.format?.replaceAll("_", " ") ?? null,
		candidate.airedFrom != null ? String(new Date(candidate.airedFrom).getUTCFullYear()) : null,
		candidate.totalEpisodes != null ? `${candidate.totalEpisodes} eps` : null,
	];
	return details.filter((detail) => detail !== null).join(" · ");
};

interface CreateEntryDialogProps {
	onCancel: () => void;
	/** Called with the new entry's id right after a successful create — e.g. so the section page can add it to the section being viewed. */
	onCreated: (entryId: EntryId) => void;
	/** Fills in the title, e.g. a franchise's name when adding to it. */
	initialTitle?: string;
}

/**
 * Minimal new-entry form: title + media type are all the backend requires, status/favorite are common enough to set up front. Everything else (score, notes, cover, tags) is edited afterward from the entry detail panel.
 * "Find on AniList" optionally picks the match up front, so the entry is created with its source. AniList is only searched from that button, never while typing.
 */
export const CreateEntryDialog = ({ onCancel, onCreated, initialTitle = "" }: CreateEntryDialogProps) => {
	const { data: settings } = useSettings();
	const titleInputId = useId();

	const [title, setTitle] = useState(initialTitle);
	const [mediaType, setMediaType] = useState<MediaType>("tv");
	const [status, setStatus] = useState<Status>(settings?.defaultEntryStatus ?? "unsorted");
	const [favorite, setFavorite] = useState(false);
	const [anilistMatch, setAnilistMatch] = useState<SourceCandidate | null>(null);
	const [pickingMatch, setPickingMatch] = useState(false);

	const { mutate: createEntry, isPending } = useCreateEntry();

	const handleMatchPicked = (candidate: SourceCandidate) => {
		setAnilistMatch(candidate);
		const matchedMediaType = mediaTypeForAnilistFormat(candidate.format);
		if (matchedMediaType) setMediaType(matchedMediaType);
		// The title stays the user's own choice; it's only filled in when they haven't typed one
		if (!title.trim()) setTitle(candidate.englishTitle || candidate.japaneseTitle);
		setPickingMatch(false);
	};

	const handleSubmit = () => {
		const trimmed = title.trim();
		if (!trimmed || isPending) return;

		createEntry(
			{
				title: trimmed,
				mediaType,
				status,
				favorite,
				note: null,
				score: null,
				progress: null,
				coverOverride: null,
				totalEpisodesOverride: null,
				tags: [],
				source: anilistMatch ? toEntrySource(anilistMatch) : null,
			},
			{ onSuccess: onCreated },
		);
	};

	return (
		<>
			<FormDialog title="Add Entry" confirmLabel="Create" onSubmit={handleSubmit} onCancel={onCancel} submitDisabled={!title.trim() || isPending}>
				<EditRow>
					<EditLabel htmlFor={titleInputId}>Title</EditLabel>
					<TitleRow>
						<Input id={titleInputId} type="text" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Frieren: Beyond Journey's End" autoFocus />
						<FindButton type="button" onClick={() => setPickingMatch(true)}>
							<Search size={13} /> Find on AniList
						</FindButton>
					</TitleRow>
				</EditRow>
				{anilistMatch && (
					<EditRow>
						<EditLabel as="span">AniList match</EditLabel>
						<MatchCard>
							{anilistMatch.coverUrl && <MatchCover src={anilistMatch.coverUrl} alt="" />}
							<MatchInfo>
								<MatchTitle>{anilistMatch.englishTitle || anilistMatch.japaneseTitle}</MatchTitle>
								<MatchMeta>{describeCandidate(anilistMatch)}</MatchMeta>
							</MatchInfo>
							<RemoveMatchButton type="button" aria-label="Remove AniList match" title="Remove match" onClick={() => setAnilistMatch(null)}>
								<X size={14} />
							</RemoveMatchButton>
						</MatchCard>
					</EditRow>
				)}
				<EditRow>
					<EditLabel>Media Type</EditLabel>
					<MediaTypeMenu mediaType={mediaType} onChange={setMediaType} />
				</EditRow>
				<EditRow>
					<EditLabel>Status</EditLabel>
					<StatusMenu status={status} onChange={setStatus} />
				</EditRow>
				<EditRow>
					<EditLabel>Favorite</EditLabel>
					<FavoriteToggle type="button" $active={favorite} onClick={() => setFavorite((isFavorite) => !isFavorite)}>
						<Star size={13} fill={favorite ? "currentColor" : "none"} />
						{favorite ? "Favorited" : "Not favorited"}
					</FavoriteToggle>
				</EditRow>
			</FormDialog>
			{/* A sibling, not a child: the picker is a dialog of its own, opened on top of this one */}
			{pickingMatch && <SourceMatchPicker entryTitle={title.trim()} confirmLabel="Use this match" onSelect={handleMatchPicked} onClose={() => setPickingMatch(false)} />}
		</>
	);
};
