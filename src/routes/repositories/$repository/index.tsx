import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, Link, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from "react";
import * as v from "valibot";

import { stepLabel } from "@/components/analysis-loading-screen";
import { AnalysisSkeleton } from "@/components/page-skeletons";
import { RepoDriverTour, startRepoDriverTour } from "@/components/repo-driver-tour";
import { TourTriggerButton } from "@/components/tour-trigger-button";
import { H1, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import {
	analyzeRepository,
	getAnalysisQueryOptions,
	getJobStatus,
	getRepositoriesQuery,
	getRunsQueryOptions,
} from "@/lib/github/api";
import { riskScale } from "@/lib/interpret";
import { fmtRunDate } from "@/lib/runs";

import { AnalyzeDialog, type AnalyzeDialogMode } from "./-components/analyze-dialog";
import { Heatmap } from "./-components/repo-overview/heatmap";
import { RepoSummary } from "./-components/repo-overview/repo-summary";
import { RunSelect } from "./-components/run-select";

const REPO_TOUR_KEY = "gomi:repo_detail_tour_seen";

export const Route = createFileRoute("/repositories/$repository/")({
	validateSearch: v.object({ run: v.optional(v.string()) }),
	loaderDeps: ({ search }) => ({ run: search.run }),
	component: RouteComponent,
	pendingComponent: AnalysisSkeleton,
	loader: async ({ params, deps, context }) => {
		try {
			return await context.queryClient.ensureQueryData(
				getAnalysisQueryOptions(params.repository, deps.run),
			);
		} catch (e) {
			const msg = e instanceof Error ? e.message : String(e);
			console.error("[loader] failed to load analysis for", params.repository, e);
			if (msg.toLowerCase().includes("not found")) {
				// Only the newest runs are kept, so a link to an old one can expire.
				if (deps.run) throw redirect({ to: "/repositories/$repository", params });
				throw redirect({ to: "/repositories" });
			}
			throw e;
		}
	},
});

function RouteComponent(): JSX.Element {
	const analysis = Route.useLoaderData();
	const { repository } = Route.useParams();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { run } = Route.useSearch();
	const navigate = Route.useNavigate();
	const [dialog, setDialog] = useState<AnalyzeDialogMode | null>(null);
	const [selectedFilter, setSelectedFilter] = useState<
		"all" | "risky" | "acceptable" | "low-conf"
	>("all");
	const [pendingJobId, setPendingJobId] = useState<string | null>(null);
	const isPastJob = useRef(false);
	const [jobError, setJobError] = useState<string | null>(null);
	const [showTour, setShowTour] = useState(() => !localStorage.getItem(REPO_TOUR_KEY));

	const reposQuery = useQuery(getRepositoriesQuery);
	const runs = useQuery(getRunsQueryOptions(repository)).data ?? [];

	const repoName = analysis.repoUrl
		.replace(/\.git$/, "")
		.split("/")
		.slice(-2)
		.join("/");

	const [owner, name] = repoName.split("/");
	const repoMatch = reposQuery.data?.repositories.find((r) => r.fullName === repoName);

	const scale = useMemo(
		() => riskScale(analysis.fileResults, analysis.threshold),
		[analysis.fileResults, analysis.threshold],
	);

	const showResult = useCallback(
		async (pastRun?: string) => {
			// invalidateQueries only marks it stale; the loader's ensureQueryData would still
			// return the old result. Remove it so the loader fetches the new one.
			queryClient.removeQueries({ queryKey: ["analysis", repository] });
			queryClient.removeQueries({ queryKey: ["runs", repository] });
			const { length } = await queryClient.fetchQuery(getRunsQueryOptions(repository));
			if (pastRun && length > 1) {
				await navigate({
					to: "/repositories/$repository/compare",
					params: { repository },
					search: { base: pastRun },
				});
				return;
			}
			await navigate({ search: {} });
			await router.invalidate();
		},
		[navigate, queryClient, repository, router],
	);

	const reportRefreshError = () =>
		setJobError("The analysis finished, but this page couldn't refresh. Reload to see it.");

	const analyzeMutation = useMutation({
		mutationFn: analyzeRepository,
		onMutate: () => {
			setJobError(null);
		},
		onSuccess: (data) => {
			if (data.type === "cached") {
				showResult().catch(reportRefreshError);
			} else {
				setPendingJobId(data.jobId);
			}
		},
		onError: (error) => {
			console.error("Reanalysis failed:", error);
		},
	});

	const jobQuery = useQuery({
		queryKey: ["analyzeJob", pendingJobId],
		queryFn: () => getJobStatus(pendingJobId!),
		enabled: pendingJobId !== null,
		refetchInterval: (query) => {
			const status = query.state.data?.status;
			return !status || status === "pending" || status === "running" ? 2000 : false;
		},
	});

	useEffect(() => {
		if (!pendingJobId) return;
		if (jobQuery.isError) {
			setJobError("Lost track of this analysis. Please try again.");
			setPendingJobId(null);
			return;
		}
		if (!jobQuery.data) return;
		const { status } = jobQuery.data;
		if (status === "done") {
			setPendingJobId(null);
			showResult(isPastJob.current ? jobQuery.data.result?.runId : undefined).catch(
				reportRefreshError,
			);
		} else if (status === "failed") {
			setJobError(jobQuery.data.error ?? "Unknown error");
			setPendingJobId(null);
		}
	}, [jobQuery.data, jobQuery.isError, pendingJobId, showResult]);

	const isBusy = analyzeMutation.isPending || pendingJobId !== null;
	const currentStep =
		pendingJobId && jobQuery.data?.step
			? stepLabel(jobQuery.data.step, jobQuery.data.queue_position)
			: null;

	const handleDismissTour = () => {
		localStorage.setItem(REPO_TOUR_KEY, "1");
		setShowTour(false);
	};

	const handleStartTour = () => {
		startRepoDriverTour(handleDismissTour);
	};

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 pb-12">
			{showTour && <RepoDriverTour onDone={handleDismissTour} />}

			<header
				id="tour-repo-header"
				className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 pt-4"
			>
				<div className="min-w-0 space-y-1">
					<H1 variant="h2" className="truncate">
						<span className="text-muted-foreground font-normal">{owner}/</span>
						{name}
					</H1>
					<P className="text-muted-foreground text-sm">
						Changes in the 6 months to {fmtRunDate(analysis.windowEnd)} on{" "}
						<span className="text-foreground font-mono">{analysis.defaultBranch}</span>
						{repoMatch && <> · {repoMatch.private ? "Private" : "Public"}</>}
					</P>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<TourTriggerButton onClick={handleStartTour} />
					<Button
						variant="outline"
						size="sm"
						disabled={isBusy || !repoMatch}
						onClick={() => setDialog("current")}
					>
						{isBusy ? (currentStep ?? "Analyzing...") : "Reanalyze"}
					</Button>
					<Button
						variant="ghost"
						size="sm"
						nativeButton={false}
						render={<Link to="/repositories" />}
					>
						Other repositories
					</Button>
				</div>
				{(analyzeMutation.isError || jobError) && (
					<P className="text-destructive w-full text-sm">
						Could not re-analyze this repository:{" "}
						{jobError ?? analyzeMutation.error?.message ?? "Unknown error"}
					</P>
				)}
			</header>

			<div className="border-border flex flex-wrap items-center gap-x-4 gap-y-2 border-y py-3">
				{runs.length > 0 && (
					<RunSelect
						label="Analysis"
						runs={runs}
						value={analysis.runId}
						onChange={(id) =>
							navigate({ search: id === runs[0].id ? {} : { run: id } })
						}
					/>
				)}
				<div className="flex flex-wrap items-center gap-2 sm:ml-auto">
					<Button
						variant="outline"
						size="sm"
						disabled={isBusy || !repoMatch}
						onClick={() => setDialog("past")}
					>
						Analyze a past date
					</Button>
					{runs.length > 1 && (
						<Button
							size="sm"
							nativeButton={false}
							render={
								<Link
									to="/repositories/$repository/compare"
									params={{ repository }}
								/>
							}
						>
							Compare analyses
						</Button>
					)}
				</div>
			</div>

			<div id="tour-repo-summary" className="pb-2">
				<RepoSummary
					fileResults={analysis.fileResults}
					scale={scale}
					selectedFilter={selectedFilter}
					onSelectFilter={setSelectedFilter}
				/>
			</div>

			<div id="tour-repo-heatmap">
				<Heatmap
					fileResults={analysis.fileResults}
					scale={scale}
					repository={repoName}
					run={run}
					filter={selectedFilter}
					onFilterChange={setSelectedFilter}
				/>
			</div>

			{dialog && (
				<AnalyzeDialog
					mode={dialog}
					repoName={repoName}
					disabled={isBusy}
					onCancel={() => setDialog(null)}
					onConfirm={(asOf) => {
						setDialog(null);
						if (!repoMatch) return;
						isPastJob.current = asOf !== undefined;
						analyzeMutation.mutate({
							id: String(repoMatch.id),
							owner,
							repository: name,
							force: true,
							asOf,
						});
					}}
				/>
			)}
		</div>
	);
}
