import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowLeftIcon, TriangleAlertIcon } from "lucide-react";
import { useMemo, useState, type JSX } from "react";
import * as v from "valibot";

import { AnalysisSkeleton } from "@/components/page-skeletons";
import { H1, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { compareAnalyses, isNewlyHigh, isNoLongerHigh } from "@/lib/compare";
import { getAnalysisQueryOptions, getRunsQueryOptions } from "@/lib/github/api";
import { comparisonWarnings, pickRuns } from "@/lib/runs";

import { CHANGE_MARK, isHidden } from "./-components/compare/change-kinds";
import { RiskDiff } from "./-components/compare/risk-diff";
import { RunSelect } from "./-components/run-select";

export const Route = createFileRoute("/repositories/$repository/compare")({
	validateSearch: v.object({
		base: v.optional(v.string()),
		head: v.optional(v.string()),
		path: v.optional(v.string()),
	}),
	loaderDeps: ({ search }) => ({ base: search.base, head: search.head }),
	component: RouteComponent,
	pendingComponent: AnalysisSkeleton,
	loader: async ({ params, deps, context: { queryClient } }) => {
		const runs = await queryClient.fetchQuery(getRunsQueryOptions(params.repository));
		const picked = pickRuns(runs, deps.base, deps.head);
		if (!picked) throw redirect({ to: "/repositories/$repository", params });
		const [base, head] = await Promise.all(
			[picked.base, picked.head].map((run) =>
				queryClient.ensureQueryData(getAnalysisQueryOptions(params.repository, run.id)),
			),
		);
		return { runs, picked, base, head };
	},
});

const FILTERS = ["all", "riskier", "safer"] as const;
type Filter = (typeof FILTERS)[number];

function headline(newlyHigh: number, noLongerHigh: number): string {
	if (newlyHigh === 0 && noLongerHigh === 0)
		return "No file moved into or out of high risk between these two analyses.";
	const files = `${newlyHigh.toLocaleString()} ${newlyHigh === 1 ? "file is" : "files are"}`;
	return `${files} newly high risk, and ${noLongerHigh.toLocaleString()} no longer ${noLongerHigh === 1 ? "is" : "are"}.`;
}

function RouteComponent(): JSX.Element {
	const { runs, picked, base, head } = Route.useLoaderData();
	const { repository } = Route.useParams();
	const { path } = Route.useSearch();
	const navigate = Route.useNavigate();
	const [filter, setFilter] = useState<Filter>("all");
	const [search, setSearch] = useState("");

	const changes = useMemo(() => compareAnalyses(base, head), [base, head]);
	const hiddenCount = changes.filter((c) => isHidden(c.kind)).length;
	const counts: Record<Filter, number> = {
		all: changes.length - hiddenCount,
		riskier: changes.filter((c) => c.kind === "riskier").length,
		safer: changes.filter((c) => c.kind === "safer").length,
	};
	const [showHidden, setShowHidden] = useState(() =>
		changes.some((c) => c.path === path && isHidden(c.kind)),
	);
	const term = search.toLowerCase();
	const visible = changes.filter(
		(c) =>
			(filter === "all" ? showHidden || !isHidden(c.kind) : c.kind === filter) &&
			c.path.toLowerCase().includes(term),
	);

	const warnings = comparisonWarnings(picked.base, picked.head);
	const headIndex = runs.indexOf(picked.head);

	const toggle = (file: string) => {
		navigate({
			search: (prev) => ({ ...prev, path: file === path ? undefined : file }),
			replace: true,
			resetScroll: false,
		});
	};

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 pb-12">
			<header className="space-y-4 pt-4">
				<Link
					to="/repositories/$repository"
					params={{ repository }}
					className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
				>
					<ArrowLeftIcon className="size-4" />
					Back to {repository}
				</Link>
				<H1 variant="h2">Compare analyses</H1>
				<div className="flex flex-wrap items-center gap-x-6 gap-y-3">
					<RunSelect
						label="Before"
						runs={runs.slice(headIndex + 1)}
						value={picked.base.id}
						onChange={(id) =>
							navigate({ search: { base: id, head: picked.head.id, path } })
						}
					/>
					<RunSelect
						label="After"
						runs={runs.slice(0, -1)}
						value={picked.head.id}
						onChange={(id) =>
							navigate({ search: { base: picked.base.id, head: id, path } })
						}
					/>
				</div>
			</header>

			{warnings.length > 0 && (
				<div
					role="note"
					className="flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm"
					style={{
						backgroundColor: "var(--risk-moderate-tint)",
						color: "var(--risk-moderate-ink)",
					}}
				>
					<TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
					<div className="space-y-1">
						{warnings.map((w) => (
							<P key={w} className="text-sm text-inherit">
								{w}
							</P>
						))}
					</div>
				</div>
			)}

			<div className="space-y-1">
				<P className="text-foreground max-w-4xl text-xl leading-snug font-medium text-balance">
					{headline(
						changes.filter(isNewlyHigh).length,
						changes.filter(isNoLongerHigh).length,
					)}
				</P>
				<P className="text-muted-foreground max-w-4xl text-sm">
					Scores are partly relative to the rest of the repository, so a file's score can
					move because other files changed. Renamed files appear as removed and new.
				</P>
			</div>

			<div className="border-border bg-card overflow-hidden rounded-xl border">
				<div className="border-border flex flex-wrap items-center gap-2 border-b px-4 py-3">
					{FILTERS.map((key) => (
						<Button
							key={key}
							size="sm"
							variant={filter === key ? "secondary" : "ghost"}
							aria-pressed={filter === key}
							onClick={() => setFilter(key)}
						>
							{key === "all" ? (
								"All changes"
							) : (
								<>
									<span
										aria-hidden="true"
										className="text-xs"
										style={{ color: CHANGE_MARK[key].ink }}
									>
										{CHANGE_MARK[key].mark}
									</span>
									{CHANGE_MARK[key].label}
								</>
							)}
							<span className="text-muted-foreground font-mono text-xs tabular-nums">
								{counts[key].toLocaleString()}
							</span>
						</Button>
					))}
					<Input
						placeholder="Search by file or folder"
						aria-label="Search files"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="h-8 min-w-48 flex-1 text-sm"
					/>
				</div>
				{visible.length === 0 ? (
					<P className="text-muted-foreground flex h-32 items-center justify-center text-sm">
						{term || filter !== "all"
							? "No files match the current filter."
							: "No file's risk changed."}
					</P>
				) : (
					<RiskDiff
						key={`${picked.base.id}:${picked.head.id}:${filter}:${search}`}
						changes={visible}
						openPath={path}
						onToggle={toggle}
						repository={repository}
						baseRun={picked.base.id}
						headRun={picked.head.id}
					/>
				)}
				{filter === "all" && hiddenCount > 0 && (
					<div className="flex justify-center p-2">
						<Button
							variant="ghost"
							size="sm"
							aria-expanded={showHidden}
							onClick={() => setShowHidden(!showHidden)}
						>
							{showHidden ? "Hide" : "Show"} {hiddenCount.toLocaleString()}{" "}
							{hiddenCount === 1 ? "file" : "files"} with no change to compare
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
