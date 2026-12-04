import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import ReactDOM from "react-dom/client";

import { RouteError, RouteNotFound, RoutePending } from "./components/route-states";
import { routeTree } from "./routeTree.gen";

const queryClient = new QueryClient();

const router = createRouter({
	routeTree,
	defaultPreload: "intent",
	scrollRestoration: true,
	// Show the pending UI after 200ms and keep it for at least 400ms to avoid a flash.
	defaultPendingMs: 200,
	defaultPendingMinMs: 400,
	defaultPendingComponent: RoutePending,
	defaultErrorComponent: RouteError,
	defaultNotFoundComponent: RouteNotFound,
	context: {
		queryClient,
	},
});

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

const rootElement = document.getElementById("app")!;

// createRoot clears the inline splash from index.html on first render.
ReactDOM.createRoot(rootElement).render(
	<QueryClientProvider client={queryClient}>
		<RouterProvider router={router} />
	</QueryClientProvider>,
);
