// EntryDetailPanel.tsx
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Dices, Maximize2, X } from "lucide-react";
import { useEntryPanel, useEntryPanelState } from "../../hooks/useEntryPanel";
import { useAnimu } from "../../hooks/useAnime";
import { type Entry, type EntryId, type Section, sortedSections } from "@animulog/shared";
import { EntryDetailBody } from "./EntryDetailBody";
import { Backdrop, Content, PanelWrap, ResizeHandle, Toolbar, ToolbarButton, ToolbarGroup } from "./EntryDetailPanel.styles";
import { useModalLayer } from "../../hooks/useModalLayer";
import { useEpisodeShortcuts } from "../../hooks/useEpisodeShortcuts";

const MIN_WIDTH = 360;
const MAX_WIDTH = 1000;
const DEFAULT_WIDTH = 480;
const STORAGE_KEY = "entryPanel:width";

const useResizableWidth = () => {
	const [width, setWidth] = useState(() => {
		const stored = Number(localStorage.getItem(STORAGE_KEY));
		return Number.isFinite(stored) && stored >= MIN_WIDTH && stored <= MAX_WIDTH ? stored : DEFAULT_WIDTH;
	});
	const draggingRef = useRef(false);
	const startXRef = useRef(0);
	const startWidthRef = useRef(width);
	// The width the last drag ended on, saved on mouseup. Written only by the drag handlers, never during render.
	const draggedWidthRef = useRef(width);

	const startDragging = (e: React.MouseEvent) => {
		e.preventDefault();
		draggingRef.current = true;
		startXRef.current = e.clientX;
		startWidthRef.current = width;
		document.body.style.cursor = "ew-resize";
		document.body.style.userSelect = "none";
	};

	useEffect(() => {
		const handleMouseMove = (e: MouseEvent) => {
			if (!draggingRef.current) return;
			// Dragging the left edge left (negative clientX delta from the start) grows the panel.
			const delta = startXRef.current - e.clientX;
			const draggedWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidthRef.current + delta));
			draggedWidthRef.current = draggedWidth;
			setWidth(draggedWidth);
		};
		const handleMouseUp = () => {
			if (!draggingRef.current) return;
			draggingRef.current = false;
			document.body.style.cursor = "";
			document.body.style.userSelect = "";
			localStorage.setItem(STORAGE_KEY, String(draggedWidthRef.current));
		};
		window.addEventListener("mousemove", handleMouseMove);
		window.addEventListener("mouseup", handleMouseUp);
		return () => {
			window.removeEventListener("mousemove", handleMouseMove);
			window.removeEventListener("mouseup", handleMouseUp);
		};
	}, []);

	return { width, startDragging };
};

export const EntryDetailPanel = () => {
	const { openEntryId, randomPickEntryIds } = useEntryPanelState();
	const { data: animu } = useAnimu();

	const entry = openEntryId ? animu?.entries[openEntryId] : undefined;
	if (!animu || !entry) return null;

	// Entries deleted since "Surprise me" was clicked can't be picked again
	const pickAgainEntryIds = randomPickEntryIds?.filter((entryId) => animu.entries[entryId] != null) ?? null;

	return <OpenEntryPanel entry={entry} sections={sortedSections(animu.sections)} pickAgainEntryIds={pickAgainEntryIds} />;
};

interface OpenEntryPanelProps {
	entry: Entry;
	sections: Section[];
	/** Set when "Surprise me" opened the panel: the entries "Pick again" chooses from. */
	pickAgainEntryIds: EntryId[] | null;
}

const OpenEntryPanel = ({ entry, sections, pickAgainEntryIds }: OpenEntryPanelProps) => {
	const { closePanel, openRandomPick } = useEntryPanel();
	const navigate = useNavigate();
	const location = useLocation();
	const { width, startDragging } = useResizableWidth();
	const { containerRef, backdropProps } = useModalLayer(closePanel, "entryPanel");
	useEpisodeShortcuts(entry, "entryPanel");

	const handleExpand = () => {
		const id = entry.id;
		closePanel();
		navigate(`/anime/${id}`);
	};

	const handleDeleted = () => {
		const id = entry.id;
		closePanel();
		if (location.pathname === `/anime/${id}`) navigate("/anime");
	};

	return (
		<>
			<Backdrop {...backdropProps} />
			<PanelWrap ref={containerRef} role="dialog" aria-modal="true" aria-label="Entry details" tabIndex={-1} $width={width}>
				<ResizeHandle onMouseDown={startDragging} title="Drag to resize" />

				<Toolbar>
					<ToolbarGroup>
						<ToolbarButton $variant="expand" onClick={handleExpand}>
							<Maximize2 size={13} /> Expand
						</ToolbarButton>
						{pickAgainEntryIds && pickAgainEntryIds.length > 1 && (
							<ToolbarButton $variant="expand" onClick={() => openRandomPick(pickAgainEntryIds, entry.id)}>
								<Dices size={13} /> Pick again
							</ToolbarButton>
						)}
					</ToolbarGroup>
					<ToolbarButton $variant="close" aria-label="Close" onClick={() => closePanel()}>
						<X size={14} />
					</ToolbarButton>
				</Toolbar>

				<Content>
					<EntryDetailBody key={entry.id} entry={entry} sections={sections} onDeleted={handleDeleted} />
				</Content>
			</PanelWrap>
		</>
	);
};
