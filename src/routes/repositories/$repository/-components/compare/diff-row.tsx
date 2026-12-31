import { ArrowRightIcon, ChevronRightIcon } from "lucide-react";
import { useId, type JSX } from "react";

import type { FileChange, FileSide } from "@/lib/compare";
import { RISK_BANDS } from "@/lib/interpret";
import { cn } from "@/lib/utils";

import { CHANGE_MARK, fmtDelta } from "./change-kinds";
import { FileChangeDetails } from "./file-change-details";

function Side({ side, missing }: { side: FileSide | null; missing: string }): JSX.Element {
	if (!side) return <span className="text-muted-foreground">({missing})</span>;
	const { file, band } = side;
	if (band === "insufficient" || file.riskScore == null)
		return <span className="text-muted-foreground">No score</span>;
	return (
		<span className="font-medium" style={{ color: RISK_BANDS[band].fg }}>
			{RISK_BANDS[band].label}{" "}
			<span className="font-mono tabular-nums">{file.riskScore.toFixed(2)}</span>
		</span>
	);
}

function changeText({ base, head, delta }: FileChange): string {
	if (!base) return "new";
	if (!head) return "removed";
	return delta != null ? fmtDelta(delta) : "n/a";
}

export function DiffRow(props: {
	change: FileChange;
	open: boolean;
	onToggle: () => void;
	repository: string;
	baseRun: string;
	headRun: string;
}): JSX.Element {
	const { change, open, onToggle, ...detailProps } = props;
	const { mark, label, ink } = CHANGE_MARK[change.kind];
	const detailsId = useId();

	return (
		<li className="border-border border-b">
			<button
				type="button"
				aria-expanded={open}
				aria-controls={open ? detailsId : undefined}
				onClick={onToggle}
				className="hover:bg-muted/30 focus-visible:ring-ring grid w-full cursor-pointer grid-cols-[1rem_1rem_1fr_auto] items-center gap-x-2 gap-y-1 px-4 py-2.5 text-left text-sm focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:grid-cols-[1rem_1rem_1fr_17rem_5rem]"
			>
				<ChevronRightIcon
					className={cn(
						"text-muted-foreground size-4 transition-transform",
						open && "rotate-90",
					)}
				/>
				<span className="text-center text-xs" style={{ color: ink }}>
					<span aria-hidden="true">{mark}</span>
					<span className="sr-only">{label}</span>
				</span>
				<span className="text-foreground font-medium break-all">{change.name}</span>
				<span className="col-span-2 col-start-3 row-start-2 grid grid-cols-[1fr_1rem_1fr] items-center gap-2 sm:col-span-1 sm:col-start-4 sm:row-start-1">
					<Side side={change.base} missing="new file" />
					<ArrowRightIcon className="text-muted-foreground size-3.5" aria-label="to" />
					<Side side={change.head} missing="removed" />
				</span>
				<span
					className="col-start-4 row-start-1 text-right font-mono tabular-nums sm:col-start-5"
					style={{ color: ink }}
				>
					{changeText(change)}
				</span>
			</button>
			{open && (
				<div id={detailsId} className="bg-muted/20 px-4 pt-2 pb-5 sm:pl-[4.5rem]">
					<FileChangeDetails change={change} {...detailProps} />
				</div>
			)}
		</li>
	);
}
