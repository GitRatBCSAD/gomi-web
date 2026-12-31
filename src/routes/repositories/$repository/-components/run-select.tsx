import type { JSX } from "react";

import type { AnalysisRun } from "@/lib/github/model";
import { runLabel } from "@/lib/runs";

export function RunSelect(props: {
	label: string;
	runs: AnalysisRun[];
	value: string;
	onChange: (runId: string) => void;
}): JSX.Element {
	return (
		<label className="text-muted-foreground flex min-w-0 items-center gap-2 text-sm">
			<span className="shrink-0">{props.label}</span>
			<select
				value={props.value}
				onChange={(e) => props.onChange(e.target.value)}
				className="border-input bg-background text-foreground focus-visible:ring-ring h-8 min-w-0 rounded-md border px-2.5 text-sm transition-colors focus-visible:ring-1 focus-visible:outline-none"
			>
				{props.runs.map((run) => (
					<option key={run.id} value={run.id}>
						{runLabel(run)}
					</option>
				))}
			</select>
		</label>
	);
}
