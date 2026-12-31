import type { JSX } from "react";

import { P } from "@/components/typography";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ChangeKind, FileChange } from "@/lib/compare";
import { cn } from "@/lib/utils";

import { TreemapDirLabel } from "../repo-overview/heatmap/treemap-dir-label";
import { TREEMAP_CAP, useTreemap, type FileTile } from "../repo-overview/heatmap/treemap-layout";
import { CHANGE_INFO, fmtDelta, sideText } from "./change-kinds";

const LEGEND: ChangeKind[] = [
	"newly-risky",
	"up",
	"same",
	"down",
	"no-longer-risky",
	"new",
	"removed",
	"unscored",
];

function ChangeTile(props: {
	tile: FileTile<FileChange>;
	onSelect: (path: string) => void;
}): JSX.Element {
	const { file: change, x0, y0, x1, y1 } = props.tile;
	const info = CHANGE_INFO[change.kind];
	const tooSmall = x1 - x0 < 56 || y1 - y0 < 36;

	return (
		<Tooltip>
			<TooltipTrigger
				className={cn(
					"absolute cursor-pointer overflow-hidden rounded-[3px] text-left transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--foreground)",
					!info.fill && "bg-hatch",
				)}
				style={{
					left: x0,
					top: y0,
					width: x1 - x0,
					height: y1 - y0,
					backgroundColor: info.fill,
					color: info.text,
				}}
				aria-label={`${change.path}: ${info.label}`}
				onClick={() => props.onSelect(change.path)}
			>
				{!tooSmall && (
					<div className="pointer-events-none absolute right-2 bottom-1.5 left-2">
						<P className="truncate text-xs leading-snug font-medium text-inherit">
							{change.name}
						</P>
						<P className="truncate text-[11px] leading-snug text-inherit">
							{change.delta != null ? fmtDelta(change.delta) : info.label}
						</P>
					</div>
				)}
			</TooltipTrigger>
			<TooltipContent
				side="bottom"
				align="center"
				className="bg-popover text-popover-foreground flex max-w-[18rem] flex-col items-start gap-2 border p-3"
			>
				<div className="w-full min-w-0">
					<P className="truncate text-sm font-semibold">{change.name}</P>
					{change.dir && (
						<P className="text-muted-foreground truncate font-mono text-xs">
							{change.dir}
						</P>
					)}
				</div>
				<P className="text-sm font-semibold" style={{ color: info.ink }}>
					{info.label}
				</P>
				<P className="text-muted-foreground text-sm">{info.meaning}</P>
				<P className="text-xs">
					Before: {sideText(change.base)}
					<br />
					After: {sideText(change.head)}
				</P>
			</TooltipContent>
		</Tooltip>
	);
}

export function ChangeMap(props: {
	changes: FileChange[];
	onSelect: (path: string) => void;
}): JSX.Element {
	const { ref, height, tiles, dirs, isCapped } = useTreemap(props.changes);

	return (
		<>
			<ul className="text-muted-foreground border-border flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b px-4 py-3 text-xs">
				{LEGEND.map((kind) => (
					<li key={kind} className="flex items-center gap-1.5">
						<span
							className={cn(
								"border-border size-3 rounded-[2px] border",
								!CHANGE_INFO[kind].fill && "bg-hatch",
							)}
							style={{ backgroundColor: CHANGE_INFO[kind].fill }}
						/>
						{CHANGE_INFO[kind].label}
					</li>
				))}
			</ul>
			{isCapped && (
				<P className="text-muted-foreground border-border border-b px-4 py-2 text-sm">
					Showing the {TREEMAP_CAP} most important changes out of {props.changes.length}.
					Switch to List to browse all.
				</P>
			)}
			<div ref={ref} className="relative w-full" style={{ height }}>
				{dirs.map((d) => (
					<TreemapDirLabel key={d.name} dir={d} />
				))}
				{tiles.map((t) => (
					<ChangeTile key={t.file.path} tile={t} onSelect={props.onSelect} />
				))}
			</div>
		</>
	);
}
