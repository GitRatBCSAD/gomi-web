import { queryOptions } from "@tanstack/react-query";
import * as v from "valibot";

import type { UserProfile } from "@/components/navbar";

import { ApiResponseSchema } from "../api";
import { BACKEND_URL } from "../env";
import {
	AnalysisResultSchema,
	AnalysisRunSchema,
	AnalyzeJobResponseSchema,
	JobStatusSchema,
	RepositoriesResponseSchema,
	type AnalysisResult,
	type AnalysisRun,
	type AnalyzeRepositoryRequest,
	type JobStatus,
	type RepositoriesResponse,
} from "./model";

export const authMeQueryOptions = queryOptions({
	queryKey: ["authMe"],
	queryFn: async (): Promise<UserProfile | null> => {
		try {
			const res = await fetch(`${BACKEND_URL}/auth/me`, { credentials: "include" });
			if (!res.ok) return null;
			const body = await res.json();
			return body.data;
		} catch {
			return null;
		}
	},
	staleTime: 60 * 1000,
});

async function readJson(res: Response, fallback: string): Promise<unknown> {
	let body: unknown = null;
	try {
		body = await res.json();
	} catch {
		// Non-JSON body, e.g. a 502 from the proxy.
	}
	if (!res.ok) throw new Error((body as { message?: string } | null)?.message || fallback);
	return body;
}

export async function getRepositories(forceRefresh?: boolean): Promise<RepositoriesResponse> {
	const url = forceRefresh
		? `${BACKEND_URL}/repositories?refresh=true`
		: `${BACKEND_URL}/repositories`;
	const response = await fetch(url, {
		method: "GET",
		credentials: "include",
	});
	const result = await readJson(response, "Failed to fetch repositories");
	const parsed = v.parse(ApiResponseSchema(RepositoriesResponseSchema), result);

	return parsed.data ?? { installationsCount: 0, repositories: [] };
}

export const getRepositoriesQuery = queryOptions({
	queryKey: ["repository"],
	queryFn: () => getRepositories(),
	staleTime: 5 * 60 * 1000,
	refetchOnWindowFocus: false,
});

export type AnalyzeRepositoryResponse =
	| { type: "cached"; result: import("./model").AnalysisResult }
	| { type: "job"; jobId: string };

export async function analyzeRepository(
	data: AnalyzeRepositoryRequest,
): Promise<AnalyzeRepositoryResponse> {
	const res = await fetch(`${BACKEND_URL}/repositories`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		credentials: "include",
		body: JSON.stringify(data),
	});
	const json = await readJson(res, "Failed to analyze repository");
	if (res.status === 200) {
		const parsed = v.parse(ApiResponseSchema(AnalysisResultSchema), json);
		return { type: "cached", result: parsed.data };
	}
	// 202 — job started
	const parsed = v.parse(ApiResponseSchema(AnalyzeJobResponseSchema), json);
	return { type: "job", jobId: parsed.data.jobId };
}

export async function getJobStatus(jobId: string): Promise<JobStatus> {
	const res = await fetch(`${BACKEND_URL}/repositories/jobs/${jobId}`, {
		credentials: "include",
	});
	const json = await readJson(res, "Failed to get job status");
	const parsed = v.parse(ApiResponseSchema(JobStatusSchema), json);
	return parsed.data;
}

export async function getAnalyzedRepositories(): Promise<string[]> {
	const res = await fetch(`${BACKEND_URL}/repositories/analyzed`, {
		credentials: "include",
	});
	const json = await readJson(res, "Failed to fetch analyzed repositories");
	const parsed = v.parse(ApiResponseSchema(v.array(v.string())), json);
	return parsed.data;
}

function repositoryUrl(fullName: string): string {
	const [owner, repo] = fullName.split("/");
	return `${BACKEND_URL}/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

export async function getRuns(fullName: string): Promise<AnalysisRun[]> {
	const res = await fetch(`${repositoryUrl(fullName)}/runs`, { credentials: "include" });
	const json = await readJson(res, "Failed to load analysis history");
	return v.parse(ApiResponseSchema(v.array(AnalysisRunSchema)), json).data;
}

/** Stored analyses, latest analysis window first. */
export const getRunsQueryOptions = (fullName: string) =>
	queryOptions({
		queryKey: ["runs", fullName],
		queryFn: () => getRuns(fullName),
		staleTime: 60 * 1000,
	});

export async function getAnalysis(fullName: string, run?: string): Promise<AnalysisResult> {
	const query = run ? `?run=${encodeURIComponent(run)}` : "";
	const res = await fetch(`${repositoryUrl(fullName)}/analysis${query}`, {
		credentials: "include",
	});
	const json = await readJson(res, "Analysis not found");
	try {
		const parsed = v.parse(ApiResponseSchema(AnalysisResultSchema), json);
		return parsed.data;
	} catch (e) {
		console.error("[getAnalysis] Valibot parse failed for", fullName, e);
		throw e;
	}
}

/** One stored analysis, or the latest when `run` is omitted. */
export const getAnalysisQueryOptions = (fullName: string, run?: string) =>
	queryOptions({
		queryKey: ["analysis", fullName, run ?? "latest"],
		queryFn: () => getAnalysis(fullName, run),
		staleTime: Infinity,
	});
