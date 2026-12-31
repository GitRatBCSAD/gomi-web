import { useState, type JSX } from "react";

import { P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { groupByFolder, type FileChange } from "@/lib/compare";

import { DiffRow } from "./diff-row";

const PAGE_SIZE = 100;

export function RiskDiff(props: {
	changes: FileChange[];
	openPath?: string;
	onToggle: (path: string) => void;
	repository: string;
	baseRun: string;
	headRun: string;
}): JSX.Element {
	const { changes, openPath, onToggle, ...rowProps } = props;
	const [limit, setLimit] = useState(() =>
		Math.max(PAGE_SIZE, changes.findIndex((c) => c.path === openPath) + 1),
	);
	const remaining = changes.length - limit;

	return (
		<>
			{groupByFolder(changes.slice(0, limit)).map(({ dir, files }) => (
				<section key={dir} aria-label={dir || "Top folder"}>
					<h2 className="bg-muted/50 text-muted-foreground border-border border-b px-4 py-2 font-mono text-xs break-all">
						{dir || "Top folder"}
					</h2>
					<ul>
						{files.map((change) => (
							<DiffRow
								key={change.path}
								change={change}
								open={change.path === openPath}
								onToggle={() => onToggle(change.path)}
								{...rowProps}
							/>
						))}
					</ul>
				</section>
			))}
			{remaining > 0 && (
				<div className="border-border flex items-center justify-center gap-3 border-b p-4">
					<P className="text-muted-foreground text-sm">
						{remaining.toLocaleString()} more files
					</P>
					<Button variant="outline" size="sm" onClick={() => setLimit(limit + PAGE_SIZE)}>
						Show more
					</Button>
				</div>
			)}
		</>
	);
}
