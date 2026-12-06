import { Link, type ErrorComponentProps } from "@tanstack/react-router";

import { H2, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function RoutePending() {
	return (
		<div className="flex min-h-[calc(100vh-4.5rem)] flex-1 items-center justify-center">
			<Spinner className="text-primary size-7" />
		</div>
	);
}

export function RouteError({ error, reset }: ErrorComponentProps) {
	return (
		<div className="mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
			<H2>Something went wrong</H2>
			<P className="text-muted-foreground">
				{error.message || "An unexpected error occurred."}
			</P>
			<Button onClick={reset}>Try again</Button>
		</div>
	);
}

export function RouteNotFound() {
	return (
		<div className="mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
			<H2>Page not found</H2>
			<P className="text-muted-foreground">The page you are looking for does not exist.</P>
			<Button nativeButton={false} render={<Link to="/" />}>
				Back to home
			</Button>
		</div>
	);
}
