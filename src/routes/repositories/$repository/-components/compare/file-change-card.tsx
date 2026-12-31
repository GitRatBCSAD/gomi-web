import { Link } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import type { JSX } from "react";

import { H2, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { factorChanges, type FileChange, type FileSide } from "@/lib/compare";
import { fmtPct } from "@/lib/interpret";

import { CHANGE_INFO, fmtDelta, sideText } from "./change-kinds";

const MEASURES: { label: string; value: (side: FileSide) => string }[] = [
	{ label: "Changes in the 6 months", value: ({ file }) => String(file.commitCount) },
	{ label: "Average branches per function (CCN)", value: ({ file }) => file.avgCcn.toFixed(1) },
	{ label: "Average lines per function", value: ({ file }) => file.avgNloc.toFixed(1) },
	{ label: "Average caution in messages", value: ({ file }) => fmtPct(file.sentimentScore) },
];

function FactorChanges({ change }: { change: FileChange }): JSX.Element | null {
	const before = change.base?.file.shapBreakdown;
	const after = change.head?.file.shapBreakdown;
	if (!before || !after) return null;
	const factors = factorChanges(before, after);
	const largest = Math.max(...factors.map((f) => Math.abs(f.change)), 0.01);

	return (
		<div>
			<P className="text-foreground font-medium">What moved the score</P>
			<P className="text-muted-foreground text-sm">
				Bars right of the line push risk up compared with before, bars left push it down.
			</P>
			<ul className="mt-2">
				{factors.map((f) => {
					const raises = f.change > 0;
					const color =
						Math.abs(f.change) < 0.005
							? "var(--muted-foreground)"
							: raises
								? "var(--risk-very-high-ink)"
								: "var(--change-better-ink)";
					return (
						<li
							key={f.key}
							className="grid grid-cols-[1fr_4rem] items-center gap-x-4 gap-y-1 border-b py-2.5 text-sm last:border-0 sm:grid-cols-[13rem_1fr_4rem]"
						>
							<span>{f.name}</span>
							<div
								className="relative col-span-2 row-start-2 h-2 sm:col-span-1 sm:row-start-auto"
								aria-hidden="true"
							>
								<span className="bg-muted-foreground absolute inset-y-[-4px] left-1/2 w-0.5 -translate-x-1/2" />
								<div
									className="absolute h-2 rounded-[2px]"
									style={{
										width: `${(Math.abs(f.change) / largest) * 50}%`,
										left: raises ? "50%" : undefined,
										right: raises ? undefined : "50%",
										backgroundColor: color,
									}}
								/>
							</div>
							<span className="text-right font-mono tabular-nums" style={{ color }}>
								{fmtDelta(f.change)}
							</span>
						</li>
					);
				})}
			</ul>
			<P className="text-muted-foreground mt-2 text-xs">
				Numbers are in the model's internal units (log-odds). Some factors are ranked
				against the rest of the repository, so they can move even if this file didn't.
			</P>
		</div>
	);
}

export function FileChangeCard(props: {
	change: FileChange;
	repository: string;
	baseRun: string;
	headRun: string;
	onClose: () => void;
}): JSX.Element {
	const { change, repository, baseRun, headRun, onClose } = props;
	const info = CHANGE_INFO[change.kind];
	const sides = [
		{ title: "Before", side: change.base, run: baseRun },
		{ title: "After", side: change.head, run: headRun },
	];

	return (
		<Card>
			<CardHeader>
				<div className="flex items-start justify-between gap-3">
					<div className="min-w-0">
						{change.dir && (
							<P className="text-muted-foreground font-mono text-sm break-all">
								{change.dir}
							</P>
						)}
						<H2 variant="h4" className="break-all">
							{change.name}
						</H2>
					</div>
					<Button variant="ghost" size="sm" aria-label="Close file" onClick={onClose}>
						<XIcon />
					</Button>
				</div>
				<P className="text-sm">
					<span className="font-semibold" style={{ color: info.ink }}>
						{info.label}.
					</span>{" "}
					<span className="text-muted-foreground">{info.meaning}</span>
				</P>
			</CardHeader>
			<CardContent className="space-y-6">
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="text-muted-foreground border-b text-left">
								<th className="py-2 pr-4 font-medium">Measure</th>
								{sides.map(({ title }) => (
									<th key={title} className="py-2 pr-4 font-medium">
										{title}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							<tr className="border-b">
								<td className="text-muted-foreground py-2 pr-4">Risk</td>
								{sides.map(({ title, side }) => (
									<td key={title} className="py-2 pr-4 font-medium">
										{sideText(side)}
									</td>
								))}
							</tr>
							{MEASURES.map((m) => (
								<tr key={m.label} className="border-b">
									<td className="text-muted-foreground py-2 pr-4">{m.label}</td>
									{sides.map(({ title, side }) => (
										<td
											key={title}
											className="py-2 pr-4 font-mono tabular-nums"
										>
											{side ? m.value(side) : "n/a"}
										</td>
									))}
								</tr>
							))}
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
				</div>
				<FactorChanges change={change} />
			</CardContent>
		</Card>
	);
}
