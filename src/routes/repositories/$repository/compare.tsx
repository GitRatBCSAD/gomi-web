import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowLeftIcon, TriangleAlertIcon } from "lucide-react";
import { useMemo, useState, type JSX } from "react";
import * as v from "valibot";

import { AnalysisSkeleton } from "@/components/page-skeletons";
import { H1, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { compareAnalyses } from "@/lib/compare";
import { getAnalysisQueryOptions, getRunsQueryOptions } from "@/lib/github/api";
import { comparisonWarnings, pickRuns } from "@/lib/runs";

import { CHANGE_FILTERS, type ChangeFilter } from "./-components/compare/change-kinds";
import { ChangeList } from "./-components/compare/change-list";
import { ChangeMap } from "./-components/compare/change-map";
import { FileChangeCard } from "./-components/compare/file-change-card";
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

function headline(newlyRisky: number, noLongerRisky: number): string {
	if (newlyRisky === 0 && noLongerRisky === 0)
		return "No file crossed the warning line between these two analyses.";
	const files = (n: number) => `${n.toLocaleString()} ${n === 1 ? "file" : "files"}`;
	const verb = (n: number, one: string, many: string) => (n === 1 ? one : many);
	return `${files(newlyRisky)} newly ${verb(newlyRisky, "needs", "need")} attention, and ${files(noLongerRisky)} no longer ${verb(noLongerRisky, "does", "do")}.`;
}

function RouteComponent(): JSX.Element {
	const { runs, picked, base, head } = Route.useLoaderData();
	const { repository } = Route.useParams();
	const { path } = Route.useSearch();
	const navigate = Route.useNavigate();
	const [filter, setFilter] = useState<ChangeFilter>("all");
	const [search, setSearch] = useState("");

	const changes = useMemo(() => compareAnalyses(base, head), [base, head]);
	const counts = useMemo(() => {
		const result: Record<ChangeFilter, number> = {
			all: changes.length,
			"newly-risky": 0,
			"no-longer-risky": 0,
			new: 0,
			removed: 0,
		};
		for (const { kind } of changes) if (kind in result) result[kind as ChangeFilter]++;
		return result;
	}, [changes]);
	const visible = useMemo(() => {
		const term = search.toLowerCase();
		return changes.filter(
			(c) => (filter === "all" || c.kind === filter) && c.path.toLowerCase().includes(term),
		);
	}, [changes, filter, search]);

	const selected = path ? changes.find((c) => c.path === path) : undefined;
	const warnings = comparisonWarnings(picked.base, picked.head);
	const headIndex = runs.indexOf(picked.head);

	const select = (next?: string) => {
		navigate({
			search: (prev) => ({ ...prev, path: next }),
			resetScroll: next !== undefined,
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
					{headline(counts["newly-risky"], counts["no-longer-risky"])}
				</P>
				<P className="text-muted-foreground max-w-4xl text-sm">
					Scores are partly relative to the rest of the repository, so a file's score can
					move because other files changed. Renamed files appear as removed and new.
				</P>
			</div>

			{selected && (
				<FileChangeCard
					change={selected}
					repository={repository}
					baseRun={picked.base.id}
					headRun={picked.head.id}
					onClose={() => select()}
				/>
			)}

			<Tabs
				defaultValue={window.matchMedia("(max-width: 639px)").matches ? "list" : "map"}
				className="border-border bg-card gap-0 overflow-hidden rounded-xl border"
			>
				<div className="border-border flex flex-wrap items-center gap-2 border-b px-4 py-3">
					{CHANGE_FILTERS.map(({ key, label }) => (
						<Button
							key={key}
							size="sm"
							variant={filter === key ? "secondary" : "ghost"}
							aria-pressed={filter === key}
							onClick={() => setFilter(key)}
						>
							{label}
							<span className="text-muted-foreground font-mono text-xs tabular-nums">
								{counts[key]}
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
					<TabsList>
						<TabsTrigger value="map">Map</TabsTrigger>
						<TabsTrigger value="list">List</TabsTrigger>
					</TabsList>
				</div>
				{visible.length === 0 ? (
					<P className="text-muted-foreground flex h-48 items-center justify-center text-sm">
						No files match the current filter.
					</P>
				) : (
					<>
						<TabsContent value="map">
							<ChangeMap changes={visible} onSelect={select} />
						</TabsContent>
						<TabsContent value="list">
							<ChangeList
								key={`${filter}:${search}`}
								changes={visible}
								onSelect={select}
							/>
						</TabsContent>
					</>
				)}
			</Tabs>
		</div>
	);
}
