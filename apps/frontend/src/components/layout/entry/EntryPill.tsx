import styled from "styled-components";
import type { ReactNode } from "react";

const Wrap = styled.span<{ $color: string; $bg: string; $border: string }>`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	font-size: var(--font-size-md);
	padding: 2px 8px;
	border-radius: var(--radius-pill);
	color: ${({ $color }) => $color};
	background: ${({ $bg }) => $bg};
	border: 1px solid ${({ $border }) => $border};
`;

interface EntryPillProps {
	children: ReactNode;
	color?: string;
	bg?: string;
	border?: string;
}

export const EntryPill = ({ children, color = "var(--text)", bg = "var(--bg-4)", border = "var(--border)" }: EntryPillProps) => (
	<Wrap $color={color} $bg={bg} $border={border}>
		{children}
	</Wrap>
);
