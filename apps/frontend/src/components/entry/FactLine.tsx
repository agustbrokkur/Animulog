// components/entry/FactLine.tsx
import type { ReactNode } from "react";
import styled from "styled-components";

const FACT_SPACING = 20;

const FactLineClip = styled.div<{ $large?: boolean }>`
	overflow: hidden;
	font-size: ${({ $large }) => ($large ? "var(--font-size-md)" : "var(--font-size-sm)")};
	color: var(--text-dim);

	&:not(:has(> * > *)) {
		display: none;
	}
`;

/** Shifted left by one gap, so the dot before the first fact on each line falls outside the clip and only dots between facts show. */
const FactLineItems = styled.p`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	row-gap: 4px;
	margin-left: -${FACT_SPACING}px;

	> * {
		position: relative;
		margin-left: ${FACT_SPACING}px;
	}

	> *::before {
		content: "·";
		position: absolute;
		left: -${FACT_SPACING / 2 + 2}px;
		color: var(--text-dimmer);
	}
`;

/** A line of short facts separated by dots: type · year · studio · episodes · score. Wraps without leaving a dot at the start of a line. */
export const FactLine = ({ $large, children }: { $large?: boolean; children: ReactNode }) => (
	<FactLineClip $large={$large}>
		<FactLineItems>{children}</FactLineItems>
	</FactLineClip>
);

const FactItem = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 5px;
	white-space: nowrap;
`;

/** One fact in a `FactLine`. */
export const Fact = ({ title, children }: { title?: string; children: ReactNode }) => <FactItem title={title}>{children}</FactItem>;
