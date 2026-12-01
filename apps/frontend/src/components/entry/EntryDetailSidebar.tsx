// components/entry/EntryDetailSidebar.tsx
// The entry page's side column: its running time, your history with it, and the details that don't fit the fact line.
import styled from "styled-components";
import { Link } from "react-router";
import { type Entry, MEDIA_TYPE_LABELS, resolveEntry, type Section } from "@animulog/shared";
import { episodesSeen } from "../../utils/episodes";
import { DetailList, SidebarCard, SidebarCardTitle, SidebarLead, SidebarNote } from "../layout/page/PageSidebar.styles";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** AniList's format names, for the ones that read badly as they are. */
const FORMAT_LABELS: Record<string, string> = {
	TV: "TV",
	TV_SHORT: "TV short",
	MOVIE: "Film",
	SPECIAL: "Special",
	OVA: "OVA",
	ONA: "ONA",
	MUSIC: "Music video",
};

/** "45 min", "1 h 45 min", "26 h". */
const formatMinutes = (totalMinutes: number): string => {
	const roundedMinutes = Math.round(totalMinutes);
	const hours = Math.floor(roundedMinutes / 60);
	const minutes = roundedMinutes % 60;
	if (hours === 0) return `${minutes} min`;
	return minutes === 0 ? `${hours.toLocaleString()} h` : `${hours.toLocaleString()} h ${minutes} min`;
};

const formatLocalDate = (milliseconds: number) =>
	new Date(milliseconds).toLocaleDateString(undefined, {
		year: "numeric",
		month: "short",
		day: "numeric",
	});
// Air dates are calendar days stored as midnight UTC
const formatAirDate = (milliseconds: number) =>
	new Date(milliseconds).toLocaleDateString(undefined, {
		year: "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});

const formatDayCount = (dayCount: number) => (dayCount === 1 ? "1 day" : `${dayCount.toLocaleString()} days`);

const SectionLink = styled(Link)`
	color: var(--color-accent);
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
`;

const RunningTimeCard = ({ entry }: { entry: Entry }) => {
	const episodeDuration = entry.source?.episodeDuration ?? null;
	const totalEpisodes = resolveEntry(entry).displayTotalEpisodes;
	if (episodeDuration === null || totalEpisodes === null || totalEpisodes === 0) return null;
	// A film's length is already in the fact line; the card adds something only once it's been watched more than once
	if (totalEpisodes === 1 && entry.timestamps.finishedCount < 2) return null;

	const seenEpisodes = Math.min(episodesSeen(entry), totalEpisodes);
	// What's left matters while it's still open, not once dropped
	const isPartway = seenEpisodes > 0 && seenEpisodes < totalEpisodes && entry.status !== "dropped";
	const totalMinutes = totalEpisodes * episodeDuration;

	return (
		<SidebarCard aria-labelledby="entry-running-time-heading">
			<SidebarCardTitle id="entry-running-time-heading">Running time</SidebarCardTitle>
			<SidebarLead>
				{formatMinutes(totalMinutes)}
				{totalEpisodes > 1 && <small>{formatMinutes(episodeDuration)} an episode</small>}
			</SidebarLead>
			{(isPartway || entry.timestamps.finishedCount >= 2) && (
				<DetailList>
					{isPartway && (
						<>
							<dt>Seen</dt>
							<dd>{formatMinutes(seenEpisodes * episodeDuration)}</dd>
							<dt>Left</dt>
							<dd>
								{formatMinutes((totalEpisodes - seenEpisodes) * episodeDuration)} · {totalEpisodes - seenEpisodes} {totalEpisodes - seenEpisodes === 1 ? "episode" : "episodes"}
							</dd>
						</>
					)}
					{entry.timestamps.finishedCount >= 2 && (
						<>
							<dt>Over {entry.timestamps.finishedCount} viewings</dt>
							<dd>{formatMinutes(totalMinutes * entry.timestamps.finishedCount)}</dd>
						</>
					)}
				</DetailList>
			)}
		</SidebarCard>
	);
};

const HistoryCard = ({ entry }: { entry: Entry }) => {
	const { firstStarted, lastStarted, firstFinished, lastFinished, finishedCount, lastDropped } = entry.timestamps;
	const hasHistory = firstStarted !== null || firstFinished !== null || lastDropped !== null;
	const firstWatchDays =
		firstStarted !== null && firstFinished !== null && firstFinished >= firstStarted ? Math.max(1, Math.round((firstFinished - firstStarted) / MILLISECONDS_PER_DAY)) : null;

	return (
		<SidebarCard aria-labelledby="entry-history-heading">
			<SidebarCardTitle id="entry-history-heading">Your history</SidebarCardTitle>
			{hasHistory ? (
				<DetailList>
					{firstStarted !== null && (
						<>
							<dt>First started</dt>
							<dd>{formatLocalDate(firstStarted)}</dd>
						</>
					)}
					{lastStarted !== null && lastStarted !== firstStarted && (
						<>
							<dt>Last started</dt>
							<dd>{formatLocalDate(lastStarted)}</dd>
						</>
					)}
					{firstFinished !== null && (
						<>
							<dt>First finished</dt>
							<dd>{formatLocalDate(firstFinished)}</dd>
						</>
					)}
					{firstWatchDays !== null && (
						<>
							<dt>First watch took</dt>
							<dd>{formatDayCount(firstWatchDays)}</dd>
						</>
					)}
					{lastFinished !== null && lastFinished !== firstFinished && (
						<>
							<dt>Last finished</dt>
							<dd>{formatLocalDate(lastFinished)}</dd>
						</>
					)}
					{finishedCount >= 2 && (
						<>
							<dt>Times finished</dt>
							<dd>{finishedCount}</dd>
						</>
					)}
					{lastDropped !== null && (
						<>
							<dt>Last dropped</dt>
							<dd>{formatLocalDate(lastDropped)}</dd>
						</>
					)}
				</DetailList>
			) : (
				<SidebarNote>No dates recorded yet. They fill in from now on whenever its status changes.</SidebarNote>
			)}
		</SidebarCard>
	);
};

const DetailsCard = ({ entry, sections }: { entry: Entry; sections: Section[] }) => {
	const source = entry.source;
	const section = sections.find((candidate) => candidate.kind === "manual" && candidate.entryIds.includes(entry.id));
	// Only when it says more than the media type in the fact line, e.g. "TV short" or "ONA"
	const formatName = source?.format ? (FORMAT_LABELS[source.format] ?? source.format) : null;
	const formatLabel = formatName !== null && formatName !== MEDIA_TYPE_LABELS[entry.mediaType] ? formatName : null;
	const studios = source?.studios ?? [];
	const airedFrom = source?.airedFrom ?? null;
	const airedTo = source?.airedTo ?? null;
	const aired =
		airedFrom === null
			? null
			: airedTo === null
				? `From ${formatAirDate(airedFrom)}`
				: airedTo === airedFrom
					? formatAirDate(airedFrom)
					: `${formatAirDate(airedFrom)} – ${formatAirDate(airedTo)}`;
	const fetchedAt = source && source.provider !== "legacy" ? source.fetchedAt : null;

	return (
		<SidebarCard aria-labelledby="entry-details-heading">
			<SidebarCardTitle id="entry-details-heading">Details</SidebarCardTitle>
			<DetailList>
				{formatLabel && (
					<>
						<dt>Format</dt>
						<dd>{formatLabel}</dd>
					</>
				)}
				{aired && (
					<>
						<dt>Aired</dt>
						<dd>{aired}</dd>
					</>
				)}
				{studios.length > 0 && (
					<>
						<dt>{studios.length === 1 ? "Studio" : "Studios"}</dt>
						<dd>{studios.join(", ")}</dd>
					</>
				)}
				{section && (
					<>
						<dt>Section</dt>
						<dd>
							<SectionLink to={`/sections/${section.id}`}>{section.label}</SectionLink>
						</dd>
					</>
				)}
				{fetchedAt !== null && (
					<>
						<dt>AniList data from</dt>
						<dd>{formatLocalDate(fetchedAt)}</dd>
					</>
				)}
			</DetailList>
			{!source && <SidebarNote>Not linked to AniList yet. Refetch Source finds it there.</SidebarNote>}
		</SidebarCard>
	);
};

interface EntryDetailSidebarProps {
	entry: Entry;
	sections: Section[];
}

export const EntryDetailSidebar = ({ entry, sections }: EntryDetailSidebarProps) => (
	<>
		<RunningTimeCard entry={entry} />
		<HistoryCard entry={entry} />
		<DetailsCard entry={entry} sections={sections} />
	</>
);
