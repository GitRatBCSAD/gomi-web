import type { QueryClient } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, useRouterState } from "@tanstack/react-router";

import "../styles.css";
import { Navbar } from "@/components/navbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";

export const Route = createRootRouteWithContext<{
	queryClient: QueryClient;
}>()({
	component: RootComponent,
});

function RootComponent() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });

	return (
		<ThemeProvider>
			<TooltipProvider>
				<div className="flex min-h-screen flex-col pt-[4.5rem]">
					<div key={pathname} className="gomi-fade-in flex flex-1 flex-col">
						<Outlet />
					</div>

					<Navbar />

					{/* {import.meta.env.DEV && ( */}
					{/* 	<TanStackDevtools */}
					{/* 		config={{ */}
					{/* 			position: "bottom-right", */}
					{/* 		}} */}
					{/* 		plugins={[ */}
					{/* 			{ */}
					{/* 				name: "TanStack Router", */}
					{/* 				render: <TanStackRouterDevtoolsPanel />, */}
					{/* 			}, */}
					{/* 		]} */}
					{/* 	/> */}
					{/* )} */}
				</div>
			</TooltipProvider>
		</ThemeProvider>
	);
}
