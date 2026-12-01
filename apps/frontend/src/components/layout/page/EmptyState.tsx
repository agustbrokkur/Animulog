// components/layout/page/EmptyState.tsx
import type { ReactNode } from "react";
import styled from "styled-components";

const EmptyStateWrap = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 10px;
	padding: 80px 24px;
	color: var(--text-dim);
	text-align: center;
`;

const EmptyTitle = styled.span`
	font-size: var(--font-size-md);
	font-weight: 600;
	color: var(--text-dim);
`;

const EmptyHint = styled.span`
	font-size: var(--font-size-sm);
`;

interface EmptyStateProps {
	title: ReactNode;
	hint?: ReactNode;
	/** e.g. a Retry button */
	action?: ReactNode;
}

/** The centred message a page shows when it has nothing to list. */
export const EmptyState = ({ title, hint, action }: EmptyStateProps) => (
	<EmptyStateWrap role="status">
		<EmptyTitle>{title}</EmptyTitle>
		{hint && <EmptyHint>{hint}</EmptyHint>}
		{action}
	</EmptyStateWrap>
);
