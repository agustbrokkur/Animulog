// components/ui/KeyCaps.tsx
import styled from "styled-components";

const Caps = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 3px;
`;

const KeyCap = styled.kbd`
	min-width: 20px;
	padding: 1px 6px;
	border-radius: var(--radius-sm);
	border: 1px solid var(--border-bright);
	border-bottom-width: 2px;
	background: var(--bg-4);
	color: var(--text-dim);
	font-family: inherit;
	font-size: var(--font-size-xs);
	font-weight: 600;
	line-height: 16px;
	text-align: center;
`;

/** Keys drawn as key caps, e.g. `["Ctrl", "K"]`. */
export const KeyCaps = ({ keyCaps }: { keyCaps: string[] }) => (
	<Caps>
		{keyCaps.map((keyCap) => (
			<KeyCap key={keyCap}>{keyCap}</KeyCap>
		))}
	</Caps>
);
