import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type JSX } from "react";

import { Tabs, TabsContent } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { FileRiskResult } from "@/lib/github/model";
import type { RiskScale } from "@/lib/interpret";

import { HeatmapListView } from "./heatmap-list-view";
import { Tile } from "./heatmap-tile";
import { HeatmapToolbar } from "./heatmap-toolbar";
import { getCategory, toFileInfo, type FilterKey, type SortOption } from "./heatmap-utils";
import { TreemapDirLabel } from "./treemap-dir-label";
import { TREEMAP_CAP, useTreemap } from "./treemap-layout";

export function Heatmap(props: {
	fileResults: FileRiskResult[];
	scale: RiskScale;
	repository: string;
	run?: string;
	filter?: FilterKey;
	onFilterChange?: (filter: FilterKey) => void;
}): JSX.Element {
	const [internalFilter, setInternalFilter] = useState<FilterKey>("all");
	const [search, setSearch] = useState("");
	const [sort, setSort] = useState<SortOption>("risk-desc");
	// ponytail: hoisted — avoids N useNavigate hook calls inside each Tile
	const navigate = useNavigate();

	const activeFilter = props.filter ?? internalFilter;
	const handleFilterChange = (f: FilterKey) => {
		setInternalFilter(f);
		props.onFilterChange?.(f);
	};

	// ponytail: memoized — toFileInfo is O(N*commits), avoid re-running on every render
	const data = useMemo(
		() => props.fileResults.map((r) => toFileInfo(r, props.scale)),
		[props.fileResults, props.scale],
	);

	const counts = useMemo<Record<FilterKey, number>>(
		() => ({
			all: data.length,
			risky: data.filter((f) => getCategory(f) === "risky").length,
			acceptable: data.filter((f) => getCategory(f) === "acceptable").length,
			"low-conf": data.filter((f) => getCategory(f) === "low-conf").length,
		}),
		[data],
	);

	const visible = useMemo(
		() =>
			data
				.filter((f) => {
					if (activeFilter !== "all" && getCategory(f) !== activeFilter) return false;
					if (search) {
						const fullPath = `${f.dir}${f.name}`.toLowerCase();
						if (!fullPath.includes(search.toLowerCase())) return false;
					}
					return true;
				})
				.sort((a, b) => {
					if (sort === "risk-desc") return (b.risk ?? 0) - (a.risk ?? 0);
					if (sort === "risk-asc") return (a.risk ?? 0) - (b.risk ?? 0);
					if (sort === "complexity-desc")
						return (b.complexity ?? 0) - (a.complexity ?? 0);
					if (sort === "commits-desc") return (b.commits ?? 0) - (a.commits ?? 0);
					if (sort === "name-asc") return (a.name ?? "").localeCompare(b.name ?? "");
					return 0;
				}),
		[data, activeFilter, search, sort],
	);

	const { ref, height, tiles, dirs, isCapped } = useTreemap(visible, sort === "name-asc");

	return (
		<TooltipProvider>
			<Tabs
				defaultValue={window.matchMedia("(max-width: 639px)").matches ? "list" : "heatmap"}
				className="border-border bg-card overflow-hidden rounded-xl border"
			>
				<HeatmapToolbar
					filter={activeFilter}
					onFilterChange={handleFilterChange}
					search={search}
					onSearchChange={setSearch}
					sort={sort}
					onSortChange={setSort}
					counts={counts}
				/>

				<TabsContent value="heatmap" className="m-0">
					{visible.length === 0 ? (
						<div className="text-muted-foreground flex h-48 items-center justify-center text-sm">
							No files match the current filter.
						</div>
					) : (
						<>
							{isCapped && (
								<div className="text-muted-foreground border-border border-b px-4 py-2 text-sm">
									Showing the {TREEMAP_CAP} riskiest files out of {visible.length}
									. Switch to List to browse all.
								</div>
							)}
							<div ref={ref} className="relative w-full" style={{ height }}>
								{dirs.map((d) => (
									<TreemapDirLabel key={d.name} dir={d} />
								))}
								{tiles.map((t) => (
									<Tile
										key={`${t.file.dir}${t.file.name}`}
										tile={t}
										onNavigate={(path) =>
											navigate({
												to: "/repositories/$repository/file",
												params: { repository: props.repository },
												search: { path, run: props.run },
											})
										}
									/>
								))}
							</div>
						</>
					)}
				</TabsContent>

				<TabsContent value="list" className="m-0">
					<HeatmapListView
						files={visible}
						repository={props.repository}
						run={props.run}
					/>
				</TabsContent>
			</Tabs>
		</TooltipProvider>
	);
}
