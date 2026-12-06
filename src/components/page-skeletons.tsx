import { Skeleton } from "@/components/ui/skeleton";

export function RepositoriesSkeleton() {
	return (
		<div
			role="status"
			aria-label="Loading repositories"
			className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10"
		>
			<div className="space-y-2">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-5 w-80 max-w-full" />
			</div>
			<div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<Skeleton className="h-9 w-full sm:max-w-sm" />
				<Skeleton className="h-8 w-60" />
			</div>
			<ul className="divide-border bg-card w-full divide-y overflow-hidden rounded-lg border">
				{Array.from({ length: 6 }, (_, i) => (
					<li key={i} className="flex items-center justify-between gap-4 px-4 py-4">
						<div className="space-y-2">
							<Skeleton className="h-5 w-44" />
							<Skeleton className="h-4 w-64 max-w-full" />
						</div>
						<Skeleton className="h-8 w-24" />
					</li>
				))}
			</ul>
		</div>
	);
}

export function AnalysisSkeleton() {
	return (
		<div
			role="status"
			aria-label="Loading analysis"
			className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10"
		>
			<div className="space-y-2">
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-5 w-96 max-w-full" />
			</div>
			<Skeleton className="h-96 w-full rounded-lg" />
			<div className="grid gap-4 sm:grid-cols-3">
				<Skeleton className="h-24 rounded-lg" />
				<Skeleton className="h-24 rounded-lg" />
				<Skeleton className="h-24 rounded-lg" />
			</div>
		</div>
	);
}
