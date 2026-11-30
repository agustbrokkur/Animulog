// components/layout/page/PageHeader.tsx
import type { ReactNode } from "react";
import styled from "styled-components";
import type { LucideIcon } from "lucide-react";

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
`;

const TitleRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 18px;
`;

const Title = styled.h1<{ $color: string }>`
	display: flex;
	align-items: center;
	gap: 12px;
	font-size: 26px;
	font-weight: 800;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	color: ${({ $color }) => $color};
`;

const Count = styled.span`
	display: flex;
	align-items: center;
	justify-content: center;
	min-width: 32px;
	height: 32px;
	padding: 0 10px;
	border-radius: 999px;
	background: var(--bg-4);
	font-size: 16px;
	font-weight: 600;
	letter-spacing: 0;
	text-transform: none;
	color: var(--text-dim);
`;

const Description = styled.p`
	max-width: 640px;
	/* #root centres text (index.css), so text that wraps has to opt back out */
	text-align: left;
	font-size: 13px;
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
