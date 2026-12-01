// components/layout/page/PageHeader.tsx
import type { ReactNode } from "react";
import styled from "styled-components";
import type { LucideIcon } from "lucide-react";
import { PHONE_LAYOUT } from "../../../styles/breakpoints";

const ScrollArea = styled.div`
	overflow-y: auto;
`;

/** The scrolling area every page sits in. */
export const PageScroll = ({ children }: { children: ReactNode }) => <ScrollArea>{children}</ScrollArea>;

const Header = styled.header`
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 28px 24px 20px;
	border-bottom: 1px solid var(--border);

	@media ${PHONE_LAYOUT} {
		padding: 20px 16px 16px;
	}
`;

const TitleRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 12px 18px;
`;

const Title = styled.h1<{ $color: string }>`
	display: flex;
	align-items: center;
	gap: 12px;
	min-width: 0;
	font-family: var(--font-display);
	font-size: var(--font-size-display);
	font-weight: 400;
	letter-spacing: 0.03em;
	line-height: 1;
	color: ${({ $color }) => $color};
`;

const Count = styled.span`
	display: flex;
	align-items: center;
	justify-content: center;
	min-width: 32px;
	height: 32px;
	padding: 0 10px;
	border-radius: var(--radius-pill);
	background: var(--bg-4);
	font-size: var(--font-size-md);
	font-weight: 600;
	font-family: var(--font-body);
	letter-spacing: 0;
	line-height: 1;
	color: var(--text-dim);
`;

const Description = styled.p`
	max-width: 640px;
	font-size: var(--font-size-sm);
	line-height: 1.5;
	color: var(--text-dim);
`;

const TitleActions = styled.div`
	display: flex;
	align-items: center;
	gap: 10px;
`;

const Toolbar = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
	width: 100%;
	margin-top: 12px;
`;

interface PageHeaderProps {
	icon: LucideIcon;
	title: ReactNode;
	/** Shown in a badge after the title. Left out while there's nothing to count yet (e.g. the library is loading). */
	count?: number;
	/** Colour of the title and icon. Defaults to the normal text colour. */
	color?: string;
	description?: ReactNode;
	/** Buttons on the right of the title row, e.g. Add. */
	actions?: ReactNode;
	/** The toolbar row under the title, e.g. `ListToolbar`. */
	children?: ReactNode;
}

/** The header shared by every page: icon, title and count, then an optional description and toolbar. */
export const PageHeader = ({ icon: Icon, title, count, color = "var(--text)", description, actions, children }: PageHeaderProps) => (
	<Header>
		<TitleRow>
			<Title $color={color}>
				<Icon size={24} color={color} />
				{title}
				{count !== undefined && <Count>{count}</Count>}
			</Title>
			{actions && <TitleActions>{actions}</TitleActions>}
		</TitleRow>
		{description && <Description>{description}</Description>}
		{children && <Toolbar>{children}</Toolbar>}
	</Header>
);
