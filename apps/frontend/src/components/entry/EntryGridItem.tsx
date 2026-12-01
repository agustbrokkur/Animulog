// EntryGridItem.tsx
import styled from "styled-components";
import { Star } from "lucide-react";
import { type Entry, resolveEntry, type Section } from "@animulog/shared";
import { STATUS_COLORS } from "../../types/status";
import { EpisodeStepper } from "../layout/entry/EpisodeStepper";
import { MoveMenu } from "../layout/entry/MoveMenu";
import { MediaTypeMenu } from "../layout/entry/MediaTypeMenu";
import { StatusMenu } from "../layout/entry/StatusMenu";
import { OpenButton } from "../layout/entry/OpenButton";
import React, { useState } from "react";
import { useAdjustEntryProgress, useMoveEntryToSection, useUpdateEntry, useUpdateEntryMediaType, useUpdateEntryStatus } from "../../hooks/useAnime";
import { useOpenMenuTracker } from "../../hooks/useOpenMenuTracker";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { FavoriteButton } from "../layout/entry/FavoriteButton";

const Wrap = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`;

const CoverButton = styled.button`
	display: block;
	width: 100%;
	height: 100%;
	padding: 0;
	border: none;
	background: none;
	cursor: pointer;

	&:focus-visible {
		outline: none; /* the Card shows focus instead, see below */
	}
`;

const Card = styled.div`
	position: relative;
	aspect-ratio: 2 / 3;
	border-radius: var(--radius-lg);
	overflow: hidden;
	background: var(--bg-3);
	border: 2px solid transparent;
	transition: border-color 150ms;

	&:hover,
	&:has(${CoverButton}:focus-visible) {
		border-color: var(--color-group-watching);
	}
	&:hover img {
		transform: scale(1.05);
	}
`;

const Img = styled.img`
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
	transition: transform 200ms;
`;

const ProgressBadge = styled.div<{ $color: string }>`
	position: absolute;
	top: 6px;
	left: 6px;
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: ${({ $color }) => $color};
	background: var(--scrim-strong);
	padding: 2px 6px;
	border-radius: var(--radius-pill);
	opacity: 1;
	pointer-events: none;
	transition: opacity 150ms;

	${Card}:hover &,
	${Card}:focus-within & {
		opacity: 0;
	}
`;

const RatingBadge = styled.div<{ $color: string }>`
	position: absolute;
	top: 6px;
	right: 6px;
	display: flex;
	align-items: center;
	gap: 3px;
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: ${({ $color }) => $color};
	background: var(--scrim-strong);
	padding: 2px 6px;
	border-radius: var(--radius-pill);
	pointer-events: none;
`;

const HoverScrim = styled.div<{ $forceOpen?: boolean }>`
	position: absolute;
	inset: 0;
	background: var(--scrim);
	display: flex;
	flex-direction: column;
	align-items: stretch;
	justify-content: flex-end;
	gap: 6px;
	padding: 10px;
	opacity: ${({ $forceOpen }) => ($forceOpen ? 1 : 0)};
	pointer-events: none;
	transition: opacity 150ms;

	> * {
		pointer-events: ${({ $forceOpen }) => ($forceOpen ? "auto" : "none")};
	}

	${Card}:hover &,
	${Card}:focus-within & {
		opacity: 1;
	}

	${Card}:hover & > *,
	${Card}:focus-within & > * {
		pointer-events: auto;
	}
`;

const ScrimRow = styled.div`
	display: flex;
	align-items: center;
	gap: 6px;

	> * {
		flex: 1;
		min-width: 0;
	}

	> * button {
		width: 100%;
		justify-content: center;
	}
`;

const Footer = styled.div`
	display: flex;
	align-items: flex-start;
	gap: 6px;
`;

const OrderBox = styled.div<{ $color: string }>`
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	width: 26px;
	height: 26px;
	border-radius: var(--radius);
	background: var(--bg-3);
	border: 1px solid var(--border);
	transition: border-color 150ms;

	&:focus-within {
		border-color: ${({ $color }) => $color};
	}
`;

const OrderInput = styled.input<{ $color: string }>`
	width: 100%;
	height: 100%;
	padding: 0;
	text-align: center;
	font-size: var(--font-size-xs);
	font-weight: 700;
	font-family: inherit;
	color: var(--text-dim);
	background: transparent;
	border: none;
	border-radius: inherit;
	transition:
		color 150ms,
		background 150ms;

	&:hover {
		color: var(--text);
		background: var(--bg-4);
	}

	&:focus {
		outline: none;
		color: var(--text);
		background: color-mix(in srgb, ${({ $color }) => $color} 22%, var(--bg-2));
	}
`;

const Title = styled.button`
	display: -webkit-box;
	flex: 1;
	background: none;
	border: none;
	padding: 0;
	font: inherit;
	cursor: pointer;
	font-size: var(--font-size-md);
	color: var(--text);
	white-space: initial;
	overflow: hidden;
	text-overflow: ellipsis;
	align-self: start;
	text-align: start;

	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;

	&:hover {
		color: var(--text);
	}
`;

const StepperRow = styled.div`
	display: flex;
	gap: 6px;

	> :first-child {
		flex: 1;
		min-width: 0;
	}
`;

interface Props {
	entry: Entry;
	sections: Section[];
	order?: number;
	/** Commits a new 0-based position for this entry within its section's custom order (the order box shows it from 1). Only rendered when the entry belongs to a manually-ordered section. */
	onReorder?: (newIndex: number) => void;
}

export const EntryGridItem = React.memo(({ entry, sections, order, onReorder }: Props) => {
	const { displayTitle, displayCover, displayTotalEpisodes: total } = resolveEntry(entry);
	const color = STATUS_COLORS[entry.status];
	const ratingValue = entry.score ?? entry.source?.communityRating ?? null;
	const ratingColor = entry.score != null ? "var(--color-accent)" : "var(--color-gold)";
	const { mutate: adjustProgress } = useAdjustEntryProgress();
	const { mutate: moveEntry } = useMoveEntryToSection();
	const { mutate: updateMediaType } = useUpdateEntryMediaType();
	const { mutate: updateStatus } = useUpdateEntryStatus();
	const { mutate: updateEntry } = useUpdateEntry();
	const { anyOpen: menuOpen, setMenuOpen } = useOpenMenuTracker();
	const { openPanel } = useEntryPanel();

	const toggleFavorite = () => updateEntry({ entryId: entry.id, patch: { favorite: !entry.favorite } });

	// What's typed in the order box; null when not editing, so the box shows the real position.
	// The box shows positions from 1; `order` and `onReorder` count from 0.
	const [orderDraft, setOrderDraft] = useState<string | null>(null);

	const commitOrder = () => {
		if (orderDraft === null) return;
		const typedPosition = Number.parseInt(orderDraft, 10);
		setOrderDraft(null);
		if (order == null || !onReorder || Number.isNaN(typedPosition)) return;
		if (typedPosition - 1 !== order) onReorder(Math.max(0, typedPosition - 1));
	};

	return (
		<Wrap>
			<Card>
				<CoverButton type="button" aria-label={`Open ${displayTitle}`} onClick={() => openPanel(entry.id)}>
					<Img src={displayCover ?? undefined} alt="" loading="lazy" decoding="async" />
				</CoverButton>

				<ProgressBadge $color={color}>
					{entry.progress ?? 0} / {total ?? "?"}
				</ProgressBadge>

				{ratingValue != null && (
					<RatingBadge $color={ratingColor}>
						<Star size={10} fill={ratingColor} />
						{ratingValue}
					</RatingBadge>
				)}

				<HoverScrim $forceOpen={menuOpen}>
					<StepperRow>
						<EpisodeStepper current={entry.progress ?? 0} total={total ?? undefined} onChange={(delta) => adjustProgress({ entry, delta })} transparent />
						<FavoriteButton favorite={entry.favorite} onToggle={toggleFavorite} transparent />
					</StepperRow>
					<ScrimRow onClick={(e) => e.stopPropagation()}>
						<MediaTypeMenu
							mediaType={entry.mediaType}
							onChange={(mediaType) => updateMediaType({ entry, mediaType })}
							onOpenChange={(open) => setMenuOpen("mediaType", open)}
							transparent
						/>
						<StatusMenu status={entry.status} onChange={(status) => updateStatus({ entry, status })} onOpenChange={(open) => setMenuOpen("status", open)} transparent />
					</ScrimRow>
					<ScrimRow onClick={(e) => e.stopPropagation()}>
						<MoveMenu
							sections={sections}
							entryId={entry.id}
							onMove={(sectionId) => moveEntry({ entryId: entry.id, targetSectionId: sectionId })}
							onOpenChange={(open) => setMenuOpen("move", open)}
							transparent
						/>
						<OpenButton to={`/anime/${entry.id}`} transparent />
					</ScrimRow>
				</HoverScrim>
			</Card>

			<Footer>
				{order != null && (
					<OrderBox $color={color} onClick={(e) => e.stopPropagation()}>
						<OrderInput
							$color={color}
							type="text"
							inputMode="numeric"
							value={orderDraft ?? String(order + 1)}
							onChange={(event) => setOrderDraft(event.target.value.replace(/[^0-9]/g, ""))}
							onBlur={commitOrder}
							onKeyDown={(event) => {
								if (event.key === "Enter") event.currentTarget.blur();
								if (event.key === "Escape") setOrderDraft(null);
							}}
						/>
					</OrderBox>
				)}
				<Title onClick={() => openPanel(entry.id)}>{displayTitle}</Title>
			</Footer>
		</Wrap>
	);
});
