// components/overview/ShelfEntry.tsx
import { memo } from "react";
import styled from "styled-components";
import { Plus } from "lucide-react";
import { type Entry, resolveEntry, STATUS_LABELS } from "@animulog/shared";
import { useAdjustEntryProgress } from "../../hooks/useAnime";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { STATUS_COLORS } from "../../types/status";
import { episodesSeen } from "../../utils/episodes";
import { totalEpisodesOf } from "../../utils/statistics/common";
import { CoverArt } from "../ui/CoverArt";

const Item = styled.li`
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;
`;

const CoverButton = styled.button`
	position: relative;
	display: block;
	width: 100%;
	aspect-ratio: 2 / 3;
	padding: 0;
	border: 2px solid transparent;
	border-radius: var(--radius-lg);
	overflow: hidden;
	background: var(--bg-3);
	cursor: pointer;
	transition: border-color 150ms;

	&:hover,
	&:focus-visible {
		outline: none;
		border-color: var(--color-focus);
	}
`;

const StatusTag = styled.span<{ $color: string }>`
	position: absolute;
	top: 6px;
	left: 6px;
	padding: 2px 8px;
	border-radius: var(--radius-pill);
	background: var(--scrim-strong);
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: ${({ $color }) => $color};
`;

const Title = styled.button`
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	padding: 0;
	border: none;
	background: none;
	font: inherit;
	font-size: var(--font-size-sm);
	line-height: 1.35;
	color: var(--text);
	text-align: left;
	cursor: pointer;

	&:hover {
		text-decoration: underline;
	}
`;

const Detail = styled.span`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

/** Progress and the +1 button, kept at the bottom so they line up across covers whatever the title's length. */
const ProgressBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin-top: auto;
`;

const ProgressRow = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
`;

const ProgressTrack = styled.div`
	flex: 1;
	height: 5px;
	border-radius: var(--radius-pill);
	background: var(--bg-4);
	overflow: hidden;
`;

const ProgressFill = styled.div<{ $percent: number; $color: string }>`
	width: ${({ $percent }) => $percent}%;
	height: 100%;
	background: ${({ $color }) => $color};
`;

const ProgressText = styled.span`
	font-size: var(--font-size-xs);
	font-variant-numeric: tabular-nums;
	color: var(--text-dim);
	white-space: nowrap;
`;

const NextEpisodeButton = styled.button`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 4px;
	width: 100%;
	padding: 6px 8px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	background: var(--bg-2);
	color: var(--text);
	font: inherit;
	font-size: var(--font-size-xs);
	font-weight: 600;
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

interface ShelfEntryProps {
	entry: Entry;
	/** Under the title, e.g. "★ 8.7 · 12 episodes". */
	detail?: string;
	/** Shows progress and a +1 episode button. */
	withProgress?: boolean;
}

/** One cover on an Overview shelf. Clicking it opens the entry in the side panel. */
export const ShelfEntry = memo(({ entry, detail, withProgress }: ShelfEntryProps) => {
	const { openPanel } = useEntryPanel();
	const { mutate: adjustProgress } = useAdjustEntryProgress();
	const { displayTitle, displayCover } = resolveEntry(entry);
	const seen = episodesSeen(entry);
	const totalEpisodes = totalEpisodesOf(entry);
	const allSeen = totalEpisodes !== null && seen >= totalEpisodes;
	const statusColor = STATUS_COLORS[entry.status];

	return (
		<Item>
			<CoverButton type="button" aria-label={`Open ${displayTitle}`} onClick={() => openPanel(entry.id)}>
				<CoverArt src={displayCover} title={displayTitle} />
				{withProgress && entry.status !== "watching" && <StatusTag $color={statusColor}>{STATUS_LABELS[entry.status]}</StatusTag>}
			</CoverButton>
			<Title type="button" onClick={() => openPanel(entry.id)} title={displayTitle}>
				{displayTitle}
			</Title>
			{detail && <Detail>{detail}</Detail>}
			{withProgress && (
				<ProgressBlock>
					<ProgressRow>
						<ProgressTrack aria-hidden="true">
							<ProgressFill $percent={totalEpisodes ? Math.min(100, (seen / totalEpisodes) * 100) : 0} $color={statusColor} />
						</ProgressTrack>
						<ProgressText>
							{seen} / {totalEpisodes ?? "?"}
						</ProgressText>
					</ProgressRow>
					<NextEpisodeButton type="button" disabled={allSeen} onClick={() => adjustProgress({ entry, delta: 1 })} aria-label={`One episode more of ${displayTitle}`}>
						{allSeen ? (
							"Every episode seen"
						) : (
							<>
								<Plus size={12} /> 1 episode
							</>
						)}
					</NextEpisodeButton>
				</ProgressBlock>
			)}
		</Item>
	);
});
