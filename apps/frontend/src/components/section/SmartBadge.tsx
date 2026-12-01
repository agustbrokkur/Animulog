// components/section/SmartBadge.tsx
import styled from "styled-components";
import { Sparkles } from "lucide-react";

const Badge = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	flex-shrink: 0;
	padding: 2px 8px;
	border-radius: var(--radius-pill);
	border: 1px solid var(--border);
	background: var(--bg-4);
	color: var(--text-dim);
	font-size: var(--font-size-xs);
	font-weight: 600;
	letter-spacing: 0.02em;
	text-transform: none;
`;

const IconOnly = styled.span`
	display: inline-flex;
	flex-shrink: 0;
	opacity: 0.7;
`;

const TOOLTIP ="Smart section: fills itself with the entries that match its rules";

/** Marks a smart section. `iconOnly` fits it into a tight row, like the sidebar. */
export const SmartBadge = ({ iconOnly = false }: { iconOnly?: boolean }) =>
	iconOnly ? (
		<IconOnly title={TOOLTIP} aria-label="Smart section" role="img">
			<Sparkles size={12} />
		</IconOnly>
	) : (
		<Badge title={TOOLTIP}>
			<Sparkles size={11} />
			Smart
		</Badge>
	);
