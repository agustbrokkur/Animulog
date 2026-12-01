import styled from "styled-components";

const Main = styled.button`
	display: block;
	background: none;
	border: none;
	padding: 0;
	font: inherit;
	text-align: left;
	cursor: pointer;
	font-size: var(--font-size-lg);
	font-weight: 600;
	color: var(--text);
	&:hover {
		color: var(--color-brand);
	}
`;

const Sub = styled.p`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
	margin-top: 2px;
`;

export const EntryTitle = ({ onClick, title, subtitle, englishSubtitle }: { onClick: () => void; title: string; subtitle?: string; englishSubtitle?: string }) => (
	<div>
		<Main onClick={onClick}>{title}</Main>
		{subtitle && (
			<Sub>
				{subtitle} ({englishSubtitle})
			</Sub>
		)}
	</div>
);
