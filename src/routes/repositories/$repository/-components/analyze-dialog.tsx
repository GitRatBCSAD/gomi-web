import { useState, type JSX } from "react";

import { H2, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { defaultPastDate } from "@/lib/runs";

export type AnalyzeDialogMode = "current" | "past";

export function AnalyzeDialog(props: {
	mode: AnalyzeDialogMode;
	repoName: string;
	disabled: boolean;
	onCancel: () => void;
	onConfirm: (asOf?: string) => void;
}): JSX.Element {
	const { mode, repoName, disabled, onCancel, onConfirm } = props;
	const [date, setDate] = useState(() => defaultPastDate());
	const today = new Date().toISOString().slice(0, 10);
	const isPast = mode === "past";

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
			<form
				role="dialog"
				aria-modal="true"
				aria-labelledby="analyze-dialog-title"
				className="bg-background-900 border-border/40 flex w-full max-w-md flex-col gap-4 rounded-2xl border p-6 shadow-2xl"
				onSubmit={(e) => {
					e.preventDefault();
					onConfirm(isPast ? date : undefined);
				}}
			>
				<H2 variant="h4" id="analyze-dialog-title">
					{isPast ? `Analyze ${repoName} on a past date?` : `Reanalyze ${repoName}?`}
				</H2>
				<P className="text-muted-foreground text-sm leading-relaxed">
					{isPast
						? "Gomi will score the code as it was on this date, using the 6 months of changes before it. You can then compare it with your other analyses."
						: `Are you sure you want to reanalyze ${repoName}? Gomi will re-read the change history, re-measure code complexity and re-score every file.`}
				</P>
				{isPast && (
					<label className="text-foreground space-y-1.5 text-sm font-medium">
						Date
						<Input
							type="date"
							required
							max={today}
							value={date}
							onChange={(e) => setDate(e.target.value)}
						/>
					</label>
				)}
				<div className="flex justify-end gap-3 pt-2">
					<Button type="button" variant="outline" size="sm" onClick={onCancel}>
						No
					</Button>
					<Button type="submit" size="sm" disabled={disabled}>
						Yes
					</Button>
				</div>
			</form>
		</div>
	);
}
