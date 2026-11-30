// EntryDetailPanel.tsx
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Maximize2, X } from "lucide-react";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { useAnimu } from "../../hooks/useAnime";
import { sortedSections, type Section } from "../../types/section";
import { EntryDetailBody } from "./EntryDetailBody";
import { Backdrop, Content, PanelWrap, ResizeHandle, Toolbar, ToolbarButton } from "./EntryDetailPanel.styles";
import type { Entry } from "../../types/entry";
import { useModalLayer } from "../../hooks/useModalLayer";

const MIN_WIDTH = 360;
const MAX_WIDTH = 1000;
const DEFAULT_WIDTH = 480;
const STORAGE_KEY = "entryPanel:width";

function useResizableWidth() {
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
}

export const EntryDetailPanel = () => {
	const { openEntryId } = useEntryPanel();
	const { data: animu } = useAnimu();

	const entry = openEntryId ? animu?.entries[openEntryId] : undefined;
	if (!animu || !entry) return null;

	return <OpenEntryPanel entry={entry} sections={sortedSections(animu.sections)} />;
};

interface OpenEntryPanelProps {
	entry: Entry;
	sections: Section[];
}

const OpenEntryPanel = ({ entry, sections }: OpenEntryPanelProps) => {
	const { closePanel } = useEntryPanel();
	const navigate = useNavigate();
	const location = useLocation();
	const { width, startDragging } = useResizableWidth();
	const { containerRef, backdropProps } = useModalLayer(closePanel);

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
					<ToolbarButton $variant="expand" onClick={handleExpand}>
						<Maximize2 size={13} /> Expand
					</ToolbarButton>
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
