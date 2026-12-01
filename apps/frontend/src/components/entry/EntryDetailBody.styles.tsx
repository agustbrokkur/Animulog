import styled from "styled-components";
import { Link } from "react-router";
import { PHONE_LAYOUT } from "../../styles/breakpoints";

export const Top = styled.div<{ $large?: boolean }>`
	display: flex;
	gap: ${({ $large }) => ($large ? "32px" : "16px")};
	align-items: flex-start;

	@media ${PHONE_LAYOUT} {
		flex-direction: column;
	}
`;

export const CoverWrap = styled.div<{ $large?: boolean }>`
	width: ${({ $large }) => ($large ? "260px" : "180px")};
	max-width: 100%;
	flex-shrink: 0;
`;

export const TitleBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
`;

export const Title = styled.h2<{ $large?: boolean }>`
	font-family: var(--font-display);
	font-size: ${({ $large }) => ($large ? "var(--font-size-display)" : "var(--font-size-xl)")};
	font-weight: 400;
	letter-spacing: 0.02em;
	color: var(--text);
	line-height: 1.05;
	overflow-wrap: anywhere;
`;

export const AltTitle = styled.p<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--text);
`;

export const JpTitle = styled.p<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	color: var(--text-dim);
`;

/** Status, episodes, score and favorite, next to the title. */
export const ControlsRow = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
`;

export const ProgressBar = styled.div<{ $large?: boolean }>`
	height: ${({ $large }) => ($large ? "10px" : "4px")};
	max-width: 720px;
	background: var(--bg-4);
	border-radius: var(--radius-pill);
	overflow: hidden;
`;

export const Cover = styled.button`
	display: block;
	width: 100%;
	aspect-ratio: 2 / 3;
	padding: 0;
	border-radius: var(--radius);
	overflow: hidden;
	background: var(--bg-4);
	border: 1px solid var(--border);
	cursor: zoom-in;
	transition: opacity 100ms;

	&:enabled:hover {
		opacity: 0.85;
	}

	&:disabled {
		cursor: default;
	}

	&:focus-visible {
		outline: 2px solid var(--color-group-watching);
		outline-offset: 2px;
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
`;

export const MetaCol = styled.div<{ $large?: boolean }>`
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: ${({ $large }) => ($large ? "12px" : "8px")};
`;

/** The franchise an entry belongs to, linking to its page. */
export const FranchiseLine = styled(Link)<{ $large?: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	width: fit-content;
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--color-accent);
	font-weight: 600;
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
`;

/** A link to the entry on another site, e.g. its AniList page. */
export const ExternalSiteLink = styled.a`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	color: var(--color-accent);
	text-decoration: none;

	&:hover {
		text-decoration: underline;
	}
`;

export const SuggestedTag = styled.span`
	font-size: var(--font-size-xs);
	font-weight: 400;
	color: var(--text-dim);
`;

export const ProgressFill = styled.div<{ $percent: number; $color: string }>`
	height: 100%;
	width: ${({ $percent }) => $percent}%;
	background: ${({ $color }) => $color};
	border-radius: var(--radius-sm);
	transition: width 300ms ease;
`;

export const TagRow = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
`;

export const Tag = styled.span<{ $color: string; $bg: string; $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	font-weight: 700;
	padding: ${({ $large }) => ($large ? "3px 9px" : "2px 7px")};
	border-radius: var(--radius-pill);
	border: 1px solid ${({ $color }) => $color};
	color: ${({ $color }) => $color};
	background: ${({ $bg }) => $bg};
`;

export const FieldLabel = styled.div<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-weight: 700;
	letter-spacing: 1.2px;
	text-transform: uppercase;
	color: var(--text-dim);
`;

export const SynopsisBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`;

export const SynopsisText = styled.p<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--text-dim);
	line-height: 1.65;
	max-width: "none";
`;

export const NotesBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
`;

export const NoteDisplay = styled.button<{ $large?: boolean }>`
	display: block;
	width: 100%;
	text-align: left;
	font: inherit;
	color: inherit;
	cursor: pointer;
	padding: ${({ $large }) => ($large ? "14px 16px" : "10px 12px")};
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: var(--bg-3);
	min-height: 40px;
	transition: border-color 150ms;

	&:hover {
		border-color: var(--border-bright);
	}

	&:focus-visible {
		outline: 2px solid var(--color-group-watching);
		outline-offset: 2px;
	}
`;

export const NoteText = styled.span<{ $large?: boolean }>`
	display: block;
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--text-dim);
	line-height: 1.5;
`;

export const NoteEmpty = styled.span<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--text-dim);
	font-style: italic;
`;

export const NoteEdit = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`;

export const NoteTextarea = styled.textarea<{ $large?: boolean }>`
	width: 100%;
	font-family: inherit;
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	background: var(--bg-3);
	border: 1px solid var(--border);
	color: var(--text);
	border-radius: var(--radius);
	padding: 8px 12px;
	resize: vertical;
	min-height: 64px;
	outline: none;
	transition: border-color 150ms;

	&:focus {
		border-color: var(--color-brand);
	}
`;

export const EditToggleButton = styled.button<{ $large?: boolean }>`
	display: flex;
	align-items: center;
	gap: 6px;
	width: fit-content;
	padding: ${({ $large }) => ($large ? "10px 18px" : "8px 14px")};
	border-radius: var(--radius);
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-weight: 600;
	font-family: inherit;
	border: 1px solid var(--border);
	background: none;
	color: var(--text-dim);
	cursor: pointer;
	transition:
		background 100ms,
		color 100ms;

	&:hover {
		background: var(--bg-4);
		color: var(--text);
	}
`;

export const EditPanel = styled.div<{ $large?: boolean }>`
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: ${({ $large }) => ($large ? "20px" : "16px")};
	border-radius: var(--radius-lg);
	border: 1px solid var(--border-bright);
	background: var(--bg-3);
`;

export const EditRow = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
`;

export const EditLabel = styled.label<{ $large?: boolean }>`
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	font-weight: 700;
	letter-spacing: 1px;
	text-transform: uppercase;
	color: var(--text-dim);
`;

export const Input = styled.input<{ $large?: boolean }>`
	width: 100%;
	font-family: inherit;
	background: var(--bg-2);
	border: 1px solid var(--border);
	color: var(--text);
	border-radius: var(--radius);
	padding: ${({ $large }) => ($large ? "10px 14px" : "8px 12px")};
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	outline: none;
	transition: border-color 150ms;

	&:focus {
		border-color: var(--color-brand);
	}

	&:disabled {
		color: var(--text-dim);
		cursor: not-allowed;
	}

	&::-webkit-calendar-picker-indicator {
		filter: invert(0.6);
	}
`;

export const EpisodeRow = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
`;

export const EpisodeSep = styled.span`
	color: var(--text-dim);
`;

export const DateHint = styled.span<{ $large?: boolean }>`
	display: block;
	margin-top: 4px;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

/** Collapsed by default: watch dates fill in from status changes, so editing them is rarely needed. */
export const WatchHistory = styled.details`
	padding-top: 12px;
	border-top: 1px solid var(--border);

	&[open] > summary {
		margin-bottom: 12px;
	}
`;

export const WatchHistorySummary = styled.summary<{ $large?: boolean }>`
	width: fit-content;
	cursor: pointer;
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	font-weight: 700;
	letter-spacing: 1px;
	text-transform: uppercase;
	color: var(--text-dim);

	&:hover {
		color: var(--text);
	}
`;

export const WatchHistoryFields = styled.div`
	display: flex;
	flex-direction: column;
	gap: 12px;
`;

export const TagInputRow = styled.div`
	display: flex;
	gap: 6px;

	> input {
		flex: 1;
	}
`;

export const TagChips = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 5px;
	margin-top: 2px;
`;

export const TagChip = styled.span<{ $large?: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: ${({ $large }) => ($large ? "var(--font-size-sm)" : "var(--font-size-xs)")};
	font-weight: 600;
	padding: ${({ $large }) => ($large ? "4px 10px" : "3px 8px")};
	border-radius: var(--radius-pill);
	background: var(--color-accent-dim);
	border: 1px solid var(--color-accent);
	color: var(--color-accent);

	button {
		display: flex;
		font-size: var(--font-size-xs);
		color: inherit;
		background: none;
		border: none;
		cursor: pointer;
		padding: 0;
		line-height: 1;
		opacity: 0.7;
		transition: opacity 100ms;

		&:hover {
			opacity: 1;
		}
	}
`;

export const EditActions = styled.div`
	display: flex;
	gap: 8px;
	padding-top: 4px;
`;

export const SaveButton = styled.button<{ $large?: boolean }>`
	padding: ${({ $large }) => ($large ? "10px 22px" : "8px 18px")};
	background: var(--color-brand);
	color: var(--text-on-color);
	border-radius: var(--radius);
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-weight: 600;
	font-family: inherit;
	border: none;
	cursor: pointer;
	transition: opacity 150ms;

	&:hover {
		opacity: 0.85;
	}
`;

export const CancelButton = styled.button<{ $large?: boolean }>`
	padding: ${({ $large }) => ($large ? "10px 18px" : "8px 14px")};
	color: var(--text-dim);
	border-radius: var(--radius);
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-family: inherit;
	border: 1px solid var(--border);
	background: none;
	cursor: pointer;
	transition: background 100ms;

	&:hover {
		background: var(--bg-4);
	}
`;

export const ActionsRow = styled.div<{ $large?: boolean }>`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: ${({ $large }) => ($large ? "14px" : "8px")};
	padding-top: ${({ $large }) => ($large ? "18px" : "4px")};
	border-top: 1px solid var(--border);

	/* Groups the editing controls at the start and pushes the destructive action to the far end. */
	> *:last-child {
		margin-left: auto;
	}
`;

export const ActionButton = styled.button<{ $danger?: boolean; $large?: boolean }>`
	display: flex;
	align-items: center;
	gap: 6px;
	padding: ${({ $large }) => ($large ? "11px 18px" : "9px 14px")};
	border-radius: var(--radius);
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	font-weight: 600;
	cursor: pointer;
	font-family: inherit;
	transition:
		background 100ms,
		color 100ms,
		border-color 100ms;

	${({ $danger }) =>
		$danger
			? `
				border: 1px solid var(--border);
				background: none;
				color: var(--color-danger);

				&:hover {
					border-color: var(--color-danger);
					background: var(--color-danger-dim);
				}
			`
			: `
				border: 1px solid var(--border);
				background: none;
				color: var(--text-dim);

				&:hover {
					background: var(--bg-4);
					color: var(--text);
				}
			`}
`;
