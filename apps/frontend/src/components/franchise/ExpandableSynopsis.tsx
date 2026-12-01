// components/franchise/ExpandableSynopsis.tsx
// A synopsis cut to a few lines, with a toggle to read the rest when it doesn't fit.
import { useLayoutEffect, useRef, useState } from "react";
import styled from "styled-components";

const Synopsis = styled.p<{ $expanded: boolean; $lines: number }>`
	margin-top: 4px;
	font-size: var(--font-size-sm);
	line-height: 1.55;
	color: var(--text-dim);
	white-space: pre-line;
	${({ $expanded, $lines }) =>
		!$expanded &&
		`
		display: -webkit-box;
		-webkit-line-clamp: ${$lines};
		-webkit-box-orient: vertical;
		overflow: hidden;
	`}
`;

const SynopsisToggle = styled.button`
	align-self: flex-start;
	padding: 0;
	border: none;
	background: none;
	font: inherit;
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: var(--color-accent);
	cursor: pointer;

	&:hover {
		text-decoration: underline;
	}
`;

interface ExpandableSynopsisProps {
	synopsis: string;
	/** How many lines show before "More". */
	lines?: number;
}

export const ExpandableSynopsis = ({ synopsis, lines = 4 }: ExpandableSynopsisProps) => {
	const synopsisRef = useRef<HTMLParagraphElement>(null);
	const [expanded, setExpanded] = useState(false);
	const [overflowing, setOverflowing] = useState(false);

	useLayoutEffect(() => {
		const synopsisElement = synopsisRef.current;
		if (!synopsisElement || expanded) return;
		// Measured again when the width changes, since that changes where the text is cut
		const measureOverflow = () => setOverflowing(synopsisElement.scrollHeight > synopsisElement.clientHeight + 1);
		measureOverflow();
		const resizeObserver = new ResizeObserver(measureOverflow);
		resizeObserver.observe(synopsisElement);
		return () => resizeObserver.disconnect();
	}, [expanded, synopsis, lines]);

	return (
		<>
			<Synopsis ref={synopsisRef} $expanded={expanded} $lines={lines}>
				{synopsis}
			</Synopsis>
			{(overflowing || expanded) && (
				<SynopsisToggle type="button" aria-expanded={expanded} onClick={() => setExpanded((current) => !current)}>
					{expanded ? "Less" : "More"}
				</SynopsisToggle>
			)}
		</>
	);
};
