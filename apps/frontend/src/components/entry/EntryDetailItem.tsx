import { Star } from "lucide-react";
import { type Entry, resolveEntry, type Section, STATUS_LABELS } from "@animulog/shared";
import { MEDIA_ICONS } from "../../types/mediaType";
import { STATUS_COLORS } from "../../types/status";
import { EntryCover } from "../layout/entry/EntryCover";
import { EpisodeProgress } from "../layout/entry/EpisodeProgress";
import { EpisodeStepper } from "../layout/entry/EpisodeStepper";
import { MoveMenu } from "../layout/entry/MoveMenu";
import { MediaTypeMenu } from "../layout/entry/MediaTypeMenu";
import { StatusMenu } from "../layout/entry/StatusMenu";
import { OpenButton } from "../layout/entry/OpenButton";
import { EntryTitle } from "../layout/entry/EntryTitle";
import { EntryText } from "../layout/entry/EntryText";
import { EntryPill } from "../layout/entry/EntryPill";
import { Actions, Card, Field, FieldLabel, Info, Row } from "./EntryDetailItem.styles";
import React from "react";
import { useAdjustEntryProgress, useMoveEntryToSection, useUpdateEntry, useUpdateEntryMediaType, useUpdateEntryStatus } from "../../hooks/useAnime";
import { useOpenMenuTracker } from "../../hooks/useOpenMenuTracker";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { FavoriteButton } from "../layout/entry/FavoriteButton";
import { episodesSeen } from "../../utils/episodes";

interface EntryDetailItemProps {
	entry: Entry;
	order?: number;
	sections: Section[];
}

export const EntryDetailItem = React.memo(({ entry, order, sections }: EntryDetailItemProps) => {
	const Icon = MEDIA_ICONS[entry.mediaType];
	const { displayTitle, displayCover, displayTotalEpisodes: total } = resolveEntry(entry);
	const statusColor = STATUS_COLORS[entry.status];
	const statusBackground = `color-mix(in srgb, ${statusColor} 15%, transparent)`;
	const statusBorder = `color-mix(in srgb, ${statusColor} 40%, transparent)`;
	const { mutate: adjustProgress } = useAdjustEntryProgress();
	const { mutate: moveEntry } = useMoveEntryToSection();
	const { mutate: updateMediaType } = useUpdateEntryMediaType();
	const { mutate: updateStatus } = useUpdateEntryStatus();
	const { mutate: updateEntry } = useUpdateEntry();
	const { anyOpen: menuOpen, setMenuOpen } = useOpenMenuTracker();
	const { openPanel } = useEntryPanel();

	const toggleFavorite = () => updateEntry({ entryId: entry.id, patch: { favorite: !entry.favorite } });

	return (
		<Card>
			<EntryCover src={displayCover ?? undefined} title={displayTitle} onClick={() => openPanel(entry.id)} favorite={entry.favorite} />

			<Info>
				<div>
					<EntryPill color={statusColor} bg={statusBackground} border={statusBorder}>
						{STATUS_LABELS[entry.status].toUpperCase()}
					</EntryPill>
				</div>

				<EntryTitle
					onClick={() => openPanel(entry.id)}
					title={`${displayTitle} (${entry.mediaType.toUpperCase()})`}
					subtitle={entry.source?.japaneseTitle}
					englishSubtitle={entry.source?.englishTitle}
				/>

				<Row>
					<EntryText $muted>Added: {new Date(entry.timestamps.added).toLocaleDateString()}</EntryText>
					{entry.source?.airedFrom != null && <EntryText $muted>Released: {new Date(entry.source.airedFrom).toLocaleDateString()}</EntryText>}
					<div>{total != null && <EpisodeProgress current={episodesSeen(entry)} total={total} color={statusColor} />}</div>
				</Row>

				<Row>
					{order != null && <EntryPill>#{order + 1}</EntryPill>}
					{entry.score != null && (
						<EntryPill color="var(--color-accent)" bg="var(--color-accent-dim)" border="var(--color-accent)">
							<Star size={11} fill="var(--color-accent)" />
							{entry.score}
						</EntryPill>
					)}
					{entry.source?.communityRating != null && (
						<EntryPill color="var(--color-gold)" bg="var(--color-gold-dim)" border="var(--color-gold)">
							<Star size={11} fill="var(--color-gold)" />
							{entry.source.communityRating}
						</EntryPill>
					)}
					<EntryPill>
						<Icon size={12} />
						{entry.mediaType.toUpperCase()}
					</EntryPill>
					{total != null && <EntryPill>{total} ep</EntryPill>}
					{entry.source?.studios[0] && <EntryPill>{entry.source.studios[0]}</EntryPill>}
					{entry.source?.genres.map((g) => (
						<EntryPill key={g} color="var(--color-genre)" bg="var(--color-purple-dim)" border="var(--color-purple)">
							{g}
						</EntryPill>
					))}
				</Row>

				{entry.source?.synopsis && (
					<Field>
						<FieldLabel>Synopsis</FieldLabel>
						<EntryText $clamp={2}>{entry.source.synopsis}</EntryText>
					</Field>
				)}
				{entry.note && (
					<Field>
						<FieldLabel>Your Note</FieldLabel>
						<EntryText $italic>{entry.note}</EntryText>
					</Field>
				)}

				<Actions $forceOpen={menuOpen}>
					<EpisodeStepper current={episodesSeen(entry)} total={total ?? undefined} onChange={(delta) => adjustProgress({ entry, delta })} />
					<MediaTypeMenu
						mediaType={entry.mediaType}
						onChange={(mediaType) => updateMediaType({ entry, mediaType })}
						onOpenChange={(open) => setMenuOpen("mediaType", open)}
					/>
					<StatusMenu status={entry.status} onChange={(status) => updateStatus({ entry, status })} onOpenChange={(open) => setMenuOpen("status", open)} />
					<MoveMenu
						sections={sections}
						entryId={entry.id}
						onMove={(sectionId) => moveEntry({ entryId: entry.id, targetSectionId: sectionId })}
						onOpenChange={(open) => setMenuOpen("move", open)}
					/>
					<FavoriteButton favorite={entry.favorite} onToggle={toggleFavorite} />
					<OpenButton to={`/anime/${entry.id}`} />
				</Actions>
			</Info>
		</Card>
	);
});
