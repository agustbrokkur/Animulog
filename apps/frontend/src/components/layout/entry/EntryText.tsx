import styled from "styled-components";

export const EntryText = styled.p<{ $muted?: boolean; $italic?: boolean; $clamp?: number }>`
	font-size: var(--font-size-md);
	color: ${({ $muted }) => ($muted ? "var(--text-dim)" : "var(--text-dim)")};
	font-style: ${({ $italic }) => ($italic ? "italic" : "normal")};
	line-height: 1.6;
	${({ $clamp }) =>
		$clamp &&
		`
    display: -webkit-box;
    -webkit-line-clamp: ${$clamp};
    -webkit-box-orient: vertical;
    overflow: hidden;
  `}
`;
