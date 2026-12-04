import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import type { JSX } from "react/jsx-runtime";
import * as v from "valibot";

import { P } from "@/components/typography";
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
					await navigate({ to: "/" });
					return;
				}
				const data = await res.json();

				v.parse(ApiResponseSchema(v.object({ isNewUser: v.boolean() })), data);

				// staleTime 0: the cache may hold a pre-login null.
				await queryClient.fetchQuery({ ...authMeQueryOptions, staleTime: 0 });

				await navigate({ to: "/repositories" });
			} catch (err) {
				console.error("Auth callback error:", err);
				await navigate({ to: "/" });
			}
		}

		exchangeCode();
	}, [search.code, queryClient, navigate]);

	return (
		<div className="flex min-h-[60vh] flex-1 items-center justify-center">
			<P className="text-muted-foreground animate-pulse text-sm tracking-widest uppercase">
				Authenticating...
			</P>
		</div>
	);
}
