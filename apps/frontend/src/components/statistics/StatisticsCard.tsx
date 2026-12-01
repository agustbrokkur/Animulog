// components/statistics/StatisticsCard.tsx
import type { ReactNode } from "react";
import { Card, CardCaption, CardHeader, CardHeading, CardTitle } from "./StatisticsCard.styles";

interface StatisticsCardProps {
	title: string;
	/** The statistic in a sentence, under the title. */
	caption?: ReactNode;
	/** A link or button at the right of the header. */
	action?: ReactNode;
	/** For cards about what isn't there yet. */
	dashed?: boolean;
	children?: ReactNode;
}

/** A card on the Statistics page: a title and caption that lead with the statistic, then whatever shows it. */
export const StatisticsCard = ({ title, caption, action, dashed, children }: StatisticsCardProps) => (
	<Card $dashed={dashed} aria-label={title}>
		<CardHeader>
			<CardHeading>
				<CardTitle>{title}</CardTitle>
				{caption && <CardCaption>{caption}</CardCaption>}
			</CardHeading>
			{action}
		</CardHeader>
		{children}
	</Card>
);
