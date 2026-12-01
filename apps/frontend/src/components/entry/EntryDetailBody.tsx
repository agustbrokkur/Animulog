// EntryDetailBody.tsx
import { useId, useState } from "react";
import { ExternalLink, FolderOpen, Pencil, Plus, RefreshCw, Star, Trash2, X } from "lucide-react";
import { useAdjustEntryProgress, useAnimu, useMoveEntryToSection, useUpdateEntry, useUpdateEntryMediaType, useUpdateEntryStatus } from "../../hooks/useAnime";
import { useApplyEntrySource } from "../../hooks/useSources";
import { useEntryEditor, WATCH_HISTORY_DATE_FIELDS, type WatchHistoryDateField } from "../../hooks/useEntryEditor";
import { useNavigate } from "react-router";
import { type Entry, type EntryId, MEDIA_TYPE_LABELS, resolveEntry, type Section, toEntrySource } from "@animulog/shared";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { EntryRelations } from "./EntryRelations";
import { EntryFranchise } from "./EntryFranchise";
import { STATUS_COLORS } from "../../types/status";
import { ScoreMenu } from "../layout/entry/ScoreMenu";
import { CoverArt } from "../ui/CoverArt";
import { franchiseLinkForEntry } from "../../utils/franchiseLinks";
import { Fact, FactLine } from "./FactLine";
import { MEDIA_ICONS } from "../../types/mediaType";
import { EpisodeStepper } from "../layout/entry/EpisodeStepper";
import { MediaTypeMenu } from "../layout/entry/MediaTypeMenu";
import { StatusMenu } from "../layout/entry/StatusMenu";
import { MoveMenu } from "../layout/entry/MoveMenu";
import { SourceMatchPicker } from "../source/SourceMatchPicker";
import { ImageLightbox } from "../ui/ImageLightbox";
import {
	ActionButton,
	ActionsRow,
	AltTitle,
	CancelButton,
	ControlsRow,
	Cover,
	CoverWrap,
	DateHint,
	EditActions,
	EditLabel,
	EditPanel,
	EditRow,
	EditToggleButton,
	EpisodeRow,
	EpisodeSep,
	ExternalSiteLink,
	FieldLabel,
	FranchiseLine,
	SuggestedTag,
	Input,
	JpTitle,
	MetaCol,
	NoteDisplay,
	NoteEdit,
	NoteEmpty,
	NotesBlock,
	NoteText,
	NoteTextarea,
	ProgressBar,
	ProgressFill,
	SaveButton,
	SynopsisBlock,
	SynopsisText,
	Tag,
	TagChip,
	TagChips,
	TagInputRow,
	TagRow,
	Title,
	TitleBlock,
	Top,
	WatchHistory,
	WatchHistoryFields,
	WatchHistorySummary,
} from "./EntryDetailBody.styles";
import { FavoriteButton } from "../layout/entry/FavoriteButton";
import { episodesSeen } from "../../utils/episodes";

const formatAddedDate = (ms: number) => new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const formatDMY = (ms: number) => new Date(ms).toLocaleDateString();
// Air dates are calendar days stored as midnight UTC, so they're shown in UTC to land on the right day
const formatLongDate = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
/** "24 min each", or for a single episode (a film) its length, e.g. "1 h 45 min". */
const formatEpisodeDuration = (minutes: number, episodeCount: number): string => {
	const length = minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 > 0 ? ` ${minutes % 60} min` : ""}` : `${minutes} min`;
	return episodeCount === 1 ? length : `${length} each`;
};
const formatOptionalDate = (ms: number | null) => (ms == null ? "Unknown" : formatDMY(ms));

const WATCH_HISTORY_LABELS: Record<WatchHistoryDateField, string> = {
	firstStarted: "First Started",
	lastStarted: "Last Started",
	firstFinished: "First Finished",
	lastFinished: "Last Finished",
	lastDropped: "Last Dropped",
};

interface EntryDetailBodyProps {
	entry: Entry;
	sections: Section[];
	onDeleted: () => void;
	/** Bigger cover/title/stat-grid for the full detail page; the side panel stays compact. */
	large?: boolean;
}

export const EntryDetailBody = ({ entry, sections, onDeleted, large }: EntryDetailBodyProps) => {
	const { data: animu } = useAnimu();
	const { mutate: moveEntry } = useMoveEntryToSection();
	const { mutate: adjustProgress } = useAdjustEntryProgress();
	const { mutate: updateMediaType } = useUpdateEntryMediaType();
	const { mutate: updateStatus } = useUpdateEntryStatus();
	const { mutate: updateEntry } = useUpdateEntry();
	const { mutate: applySource } = useApplyEntrySource();
	const [pickingSource, setPickingSource] = useState(false);
	const [lightboxOpen, setLightboxOpen] = useState(false);
	const watchHistoryIdPrefix = useId();
	const navigate = useNavigate();
	const { openPanel, closePanel } = useEntryPanel();

	const currentFranchiseTitle = animu ? (Object.values(animu.franchises).find((f) => f.entryIds.includes(entry.id))?.title ?? null) : null;

	const editor = useEntryEditor(entry, currentFranchiseTitle);
	const franchiseLink = animu ? franchiseLinkForEntry(animu, entry.id) : null;

	const { displayTitle, displayCover, displayTotalEpisodes: total } = resolveEntry(entry);
	const statusColor = STATUS_COLORS[entry.status];
	const Icon = MEDIA_ICONS[entry.mediaType];
	const year = entry.source?.airedFrom != null ? new Date(entry.source.airedFrom).getUTCFullYear() : null;
	const current = episodesSeen(entry);
	const percent = total ? Math.min(100, (current / total) * 100) : 0;
	const episodeDuration = entry.source?.episodeDuration ?? null;
	// Only a real AniList match has a page there; legacy placeholders have no usable id
	const anilistUrl = entry.source?.provider === "anilist" ? `https://anilist.co/anime/${encodeURIComponent(entry.source.externalId)}` : null;
	const altTitle = entry.source?.englishTitle && entry.source.englishTitle !== displayTitle ? entry.source.englishTitle : null;

	const toggleFavorite = () => updateEntry({ entryId: entry.id, patch: { favorite: !entry.favorite } });
	// The entry page opens related entries as pages; the side panel shows them in place
	const openEntry = (entryId: EntryId) => (large ? navigate(`/anime/${entryId}`) : openPanel(entryId));

	return (
		<>
			<Top $large={large}>
				<CoverWrap $large={large}>
					<Cover type="button" disabled={!displayCover} aria-label="View cover full size" onClick={() => setLightboxOpen(true)}>
						<CoverArt src={displayCover} title={displayTitle} />
					</Cover>
				</CoverWrap>

				<MetaCol $large={large}>
					<TitleBlock>
						<Title $large={large}>{displayTitle}</Title>
						{altTitle && <AltTitle $large={large}>{altTitle}</AltTitle>}
						{entry.source?.japaneseTitle && <JpTitle $large={large}>{entry.source.japaneseTitle}</JpTitle>}
					</TitleBlock>

					{franchiseLink && (
						// From the side panel, going to the franchise's page closes the panel
						<FranchiseLine to={franchiseLink.path} $large={large} onClick={large ? undefined : closePanel}>
							<FolderOpen size={14} /> {franchiseLink.title}
							{franchiseLink.suggested && <SuggestedTag>suggested franchise</SuggestedTag>}
						</FranchiseLine>
					)}

					{/* What it is, in one line: the facts that used to fill a grid of boxes */}
					<FactLine $large={large}>
						<Fact>
							<Icon size={14} /> {MEDIA_TYPE_LABELS[entry.mediaType]}
						</Fact>
						{year != null && <Fact>{year}</Fact>}
						{entry.source?.studios[0] && <Fact>{entry.source.studios[0]}</Fact>}
						{total != null && (
							<Fact>
								{total} {total === 1 ? "episode" : "episodes"}
								{episodeDuration != null && ` · ${formatEpisodeDuration(episodeDuration, total)}`}
							</Fact>
						)}
						{entry.source?.communityRating != null && (
							<Fact title="Community score on AniList">
								<Star size={13} fill="var(--color-gold)" color="var(--color-gold)" /> {entry.source.communityRating} on AniList
							</Fact>
						)}
						{anilistUrl && (
							<Fact>
								<ExternalSiteLink href={anilistUrl} target="_blank" rel="noopener noreferrer" title="Open its page on AniList, in a new tab">
									AniList <ExternalLink size={13} />
								</ExternalSiteLink>
							</Fact>
						)}
					</FactLine>
					<FactLine $large={large}>
						{entry.source?.airedFrom != null && <Fact>Aired {formatLongDate(entry.source.airedFrom)}</Fact>}
						<Fact>Added {formatAddedDate(entry.timestamps.added)}</Fact>
					</FactLine>

					{/* What you do with it: your status, episodes, score and favorite */}
					<ControlsRow>
						<StatusMenu status={entry.status} onChange={(status) => updateStatus({ entry, status })} />
						<EpisodeStepper current={current} total={total ?? undefined} onChange={(delta) => adjustProgress({ entry, delta })} />
						<ScoreMenu score={entry.score} onChange={(score) => updateEntry({ entryId: entry.id, patch: { score } })} />
						<FavoriteButton favorite={entry.favorite} onToggle={toggleFavorite} />
					</ControlsRow>

					{total != null && (
						<ProgressBar
							$large={large}
							role="progressbar"
							aria-label="Episodes seen"
							aria-valuemin={0}
							aria-valuemax={total}
							aria-valuenow={Math.min(current, total)}
							aria-valuetext={`${current} of ${total} episodes`}
						>
							<ProgressFill $percent={percent} $color={statusColor} />
						</ProgressBar>
					)}

					{entry.tags && entry.tags.length > 0 && (
						<TagRow>
							{entry.tags.map((t) => (
								<Tag key={t} $color="var(--color-accent)" $bg="var(--color-accent-dim)" $large={large}>
									{t}
								</Tag>
							))}
						</TagRow>
					)}

					{entry.source?.genres && entry.source.genres.length > 0 && (
						<TagRow>
							{entry.source.genres.map((g) => (
								<Tag key={g} $color="var(--color-genre)" $bg="var(--color-purple-dim)" $large={large}>
									{g}
								</Tag>
							))}
						</TagRow>
					)}
				</MetaCol>
			</Top>

			{entry.source?.synopsis && (
				<SynopsisBlock>
					<FieldLabel $large={large}>Synopsis</FieldLabel>
					<SynopsisText $large={large}>{entry.source.synopsis}</SynopsisText>
				</SynopsisBlock>
			)}

			<NotesBlock>
				<FieldLabel $large={large}>Your Notes</FieldLabel>
				{editor.notesEditing ? (
					<NoteEdit>
						<NoteTextarea
							$large={large}
							autoFocus
							rows={3}
							value={editor.notesValue}
							onChange={(e) => editor.setNotesValue(e.target.value)}
							placeholder="Add your notes..."
						/>
						<EditActions>
							<SaveButton $large={large} onClick={editor.saveNotes}>
								Save
							</SaveButton>
							<CancelButton $large={large} onClick={() => editor.setNotesEditing(false)}>
								Cancel
							</CancelButton>
						</EditActions>
					</NoteEdit>
				) : (
					<NoteDisplay type="button" $large={large} onClick={editor.startNotesEdit}>
						{entry.note ? <NoteText $large={large}>{entry.note}</NoteText> : <NoteEmpty $large={large}>Click to add notes...</NoteEmpty>}
					</NoteDisplay>
				)}
			</NotesBlock>

			{animu && <EntryFranchise entry={entry} library={animu} large={large} onOpenEntry={openEntry} onOpenFranchise={large ? undefined : closePanel} />}

			{animu && <EntryRelations entry={entry} library={animu} large={large} onOpenEntry={openEntry} />}

			{!editor.editing ? (
				<EditToggleButton $large={large} onClick={editor.openEdit}>
					<Pencil size={13} /> Edit entry details
				</EditToggleButton>
			) : (
				<EditPanel $large={large}>
					<FieldLabel $large={large}>Edit Entry</FieldLabel>

					<EditRow>
						<EditLabel $large={large}>Title</EditLabel>
						<Input $large={large} type="text" value={editor.titleInput} onChange={(e) => editor.setTitleInput(e.target.value)} placeholder={displayTitle} />
					</EditRow>

					<EditRow>
						<EditLabel $large={large}>Episode Progress</EditLabel>
						<EpisodeRow>
							<Input
								$large={large}
								type="number"
								min={0}
								value={editor.progressInput}
								onChange={(e) => editor.setProgressInput(e.target.value)}
								placeholder="Current"
							/>
							<EpisodeSep>/</EpisodeSep>
							<Input
								$large={large}
								type="number"
								min={0}
								value={editor.totalEpisodesInput}
								onChange={(e) => editor.setTotalEpisodesInput(e.target.value)}
								placeholder={entry.source?.totalEpisodes != null ? String(entry.source.totalEpisodes) : "Total"}
							/>
						</EpisodeRow>
					</EditRow>

					<EditRow>
						<EditLabel $large={large}>Your Rating (1-10)</EditLabel>
						<Input
							$large={large}
							type="number"
							min={1}
							max={10}
							step={0.5}
							style={{ width: 100 }}
							value={editor.ratingInput}
							onChange={(e) => editor.setRatingInput(e.target.value)}
							placeholder="e.g. 8.5"
						/>
					</EditRow>

					<EditRow>
						<EditLabel $large={large}>Date Added</EditLabel>
						<Input $large={large} type="date" value={editor.dateAddedInput} onChange={(e) => editor.setDateAddedInput(e.target.value)} />
						<DateHint $large={large}>Currently: {formatDMY(entry.timestamps.added)}</DateHint>
					</EditRow>

					<EditRow>
						<EditLabel $large={large}>Custom Cover Image URL</EditLabel>
						<Input $large={large} type="text" value={editor.coverInput} onChange={(e) => editor.setCoverInput(e.target.value)} placeholder="https://..." />
					</EditRow>

					<EditRow>
						<EditLabel $large={large}>Franchise / Series Group</EditLabel>
						<Input
							$large={large}
							type="text"
							value={editor.franchiseInput}
							onChange={(e) => editor.setFranchiseInput(e.target.value)}
							placeholder="e.g. Fate, Monogatari, Initial D..."
						/>
					</EditRow>

					<EditRow>
						<EditLabel $large={large}>Tags</EditLabel>
						<TagInputRow>
							<Input
								$large={large}
								type="text"
								value={editor.tagDraft}
								onChange={(e) => editor.setTagDraft(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										editor.handleAddTag();
									}
								}}
								placeholder="Type a tag and press Enter..."
							/>
							<CancelButton $large={large} onClick={editor.handleAddTag}>
								<Plus size={13} /> Add
							</CancelButton>
						</TagInputRow>
						{editor.tagsState.length > 0 && (
							<TagChips>
								{editor.tagsState.map((t) => (
									<TagChip key={t} $large={large}>
										{t}
										<button onClick={() => editor.removeTag(t)}>
											<X size={11} />
										</button>
									</TagChip>
								))}
							</TagChips>
						)}
					</EditRow>

					<WatchHistory>
						<WatchHistorySummary $large={large}>Watch history</WatchHistorySummary>
						<WatchHistoryFields>
							<DateHint $large={large}>These fill in by themselves when the status changes. Edits here are saved as they are.</DateHint>
							{WATCH_HISTORY_DATE_FIELDS.map((fieldName) => (
								<EditRow key={fieldName}>
									<EditLabel $large={large} htmlFor={`${watchHistoryIdPrefix}-${fieldName}`}>
										{WATCH_HISTORY_LABELS[fieldName]}
									</EditLabel>
									<Input
										id={`${watchHistoryIdPrefix}-${fieldName}`}
										$large={large}
										type="date"
										value={editor.watchHistoryInputs[fieldName]}
										onChange={(event) => editor.setWatchHistoryInput(fieldName, event.target.value)}
									/>
									<DateHint $large={large}>Currently: {formatOptionalDate(entry.timestamps[fieldName])}</DateHint>
								</EditRow>
							))}
							<EditRow>
								<EditLabel $large={large} htmlFor={`${watchHistoryIdPrefix}-finishedCount`}>
									Times Finished
								</EditLabel>
								<Input
									id={`${watchHistoryIdPrefix}-finishedCount`}
									$large={large}
									type="number"
									min={0}
									step={1}
									style={{ width: 100 }}
									value={editor.watchHistoryInputs.finishedCount}
									onChange={(event) => editor.setWatchHistoryInput("finishedCount", event.target.value)}
								/>
							</EditRow>
						</WatchHistoryFields>
					</WatchHistory>

					<EditActions>
						<SaveButton $large={large} onClick={editor.handleSave}>
							Save changes
						</SaveButton>
						<CancelButton $large={large} onClick={() => editor.setEditing(false)}>
							Cancel
						</CancelButton>
					</EditActions>
				</EditPanel>
			)}

			<ActionsRow $large={large}>
				<MediaTypeMenu mediaType={entry.mediaType} onChange={(mediaType) => updateMediaType({ entry, mediaType })} />
				<MoveMenu sections={sections} entryId={entry.id} onMove={(sectionId) => moveEntry({ entryId: entry.id, targetSectionId: sectionId })} />
				<ActionButton $large={large} onClick={() => setPickingSource(true)}>
					<RefreshCw size={13} /> Refetch Source
				</ActionButton>
				<ActionButton $danger $large={large} onClick={() => editor.handleDeleteClick(onDeleted)}>
					<Trash2 size={13} /> Delete
				</ActionButton>
			</ActionsRow>

			{pickingSource && (
				<SourceMatchPicker
					entryTitle={displayTitle}
					onClose={() => setPickingSource(false)}
					onSelect={(candidate) => {
						applySource({ entryId: entry.id, source: toEntrySource(candidate) });
						setPickingSource(false);
					}}
				/>
			)}

			{lightboxOpen && displayCover && <ImageLightbox src={displayCover} alt={displayTitle} onClose={() => setLightboxOpen(false)} />}

			{editor.confirmUI}
		</>
	);
};
