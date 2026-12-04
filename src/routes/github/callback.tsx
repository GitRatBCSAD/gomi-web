import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { JSX } from "react/jsx-runtime";
import * as v from "valibot";

import { H2, P } from "@/components/typography";
import { Button } from "@/components/ui/button";
import { ApiResponseSchema } from "@/lib/api";
import { BACKEND_URL } from "@/lib/env";
import { authMeQueryOptions } from "@/lib/github/api";

const SearchSchema = v.object({
	code: v.string(),
});

export const Route = createFileRoute("/github/callback")({
	validateSearch: SearchSchema,
	component: RouteComponent,
});

function RouteComponent(): JSX.Element {
	const navigate = useNavigate();
	const search = Route.useSearch();
	const queryClient = useQueryClient();
	const hasFired = useRef(false);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		if (hasFired.current || !search.code) return;
		hasFired.current = true;

		async function exchangeCode() {
			try {
				const res = await fetch(`${BACKEND_URL}/auth/callback`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					credentials: "include",
					body: JSON.stringify({ code: search.code }),
				});
				if (!res.ok) {
					console.error("Auth callback failed:", res.statusText);
					setFailed(true);
					return;
				}
				const data = await res.json();

				v.parse(ApiResponseSchema(v.object({ isNewUser: v.boolean() })), data);

				// staleTime 0: the cache may hold a pre-login null.
				await queryClient.fetchQuery({ ...authMeQueryOptions, staleTime: 0 });

				await navigate({ to: "/repositories" });
			} catch (err) {
				console.error("Auth callback error:", err);
				setFailed(true);
			}
		}

		exchangeCode();
	}, [search.code, queryClient, navigate]);

	if (failed) {
		return (
			<div className="mx-auto flex min-h-[60vh] max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
				<H2>Sign-in failed</H2>
				<P className="text-muted-foreground">
					We couldn&apos;t sign you in with GitHub. Please try again.
				</P>
				<Button onClick={() => navigate({ to: "/" })}>Back to home</Button>
			</div>
		);
	}

	return (
		<div className="flex min-h-[60vh] flex-1 items-center justify-center">
			<P className="text-muted-foreground animate-pulse text-sm tracking-widest uppercase">
				Authenticating...
			</P>
		</div>
	);
}
