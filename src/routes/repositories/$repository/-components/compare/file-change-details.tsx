import { Link } from "@tanstack/react-router";
import type { JSX } from "react";

import { P } from "@/components/typography";
import { mainReason, type FileChange, type FileSide } from "@/lib/compare";
import { fmtPct } from "@/lib/interpret";
import { cn } from "@/lib/utils";

import { FactorChanges } from "./factor-changes";

const MEASURES: { label: string; value: (side: FileSide) => string }[] = [
	{ label: "Changes in the 6 months", value: ({ file }) => String(file.commitCount) },
	{ label: "Average caution in messages", value: ({ file }) => fmtPct(file.sentimentScore) },
	{ label: "Average branches per function (CCN)", value: ({ file }) => file.avgCcn.toFixed(1) },
	{ label: "Average lines per function", value: ({ file }) => file.avgNloc.toFixed(1) },
];

function explanation(change: FileChange): string {
	const reason = mainReason(change);
	if (!change.base)
		return `Only in the later analysis, so it is new or was renamed.${reason ? ` Main reason for its risk: ${reason}.` : ""}`;
	if (!change.head) return "Only in the earlier analysis, so it was removed or renamed.";
	if (change.kind === "unscored")
		return "At least one analysis had no recent changes to score this file on.";
	if (change.kind === "same") return "The score is the same in both analyses.";
	return reason ? `Main reason: ${reason}.` : "No single factor explains this change.";
}

export function FileChangeDetails(props: {
	change: FileChange;
	repository: string;
	baseRun: string;
	headRun: string;
}): JSX.Element {
	const { change, repository, baseRun, headRun } = props;
	const sides = [
		{ title: "Before", side: change.base, run: baseRun },
		{ title: "After", side: change.head, run: headRun },
	];

	return (
		<div className="max-w-3xl space-y-4">
			<P className="text-foreground text-sm font-medium">{explanation(change)}</P>
			<table className="w-full text-sm">
				<thead>
					<tr className="text-muted-foreground border-b text-left">
						<th className="py-2 pr-4 font-medium">What was measured</th>
						{sides.map(({ title }) => (
							<th key={title} className="py-2 pr-4 font-medium">
								{title}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{MEASURES.map(({ label, value }) => {
						const [before, after] = sides.map(({ side }) =>
							side ? value(side) : "n/a",
						);
						return (
							<tr
								key={label}
								className={cn(
									"border-b",
									before === after ? "text-muted-foreground" : "font-medium",
								)}
							>
								<td className="py-2 pr-4">{label}</td>
								<td className="py-2 pr-4 font-mono tabular-nums">{before}</td>
								<td className="py-2 pr-4 font-mono tabular-nums">{after}</td>
							</tr>
						);
					})}
					<tr>
						<td />
						{sides.map(({ title, side, run }) => (
							<td key={title} className="py-2 pr-4">
								{side && (
									<Link
										to="/repositories/$repository/file"
										params={{ repository }}
										search={{ path: change.path, run }}
										className="text-primary hover:underline"
									>
										Full analysis
									</Link>
								)}
							</td>
						))}
					</tr>
				</tbody>
			</table>
			<FactorChanges change={change} />
		</div>
	);
}
