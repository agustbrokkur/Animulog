import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";
import "@fontsource/bebas-neue";
import App from "./App.tsx";
import { GlobalStyle } from "./GlobalStyle.ts";
import { showErrorToast } from "./utils/showErrorToast.ts";
import { Toaster } from "sonner";

const queryClient = new QueryClient({
	defaultOptions: {
		// The server runs on this machine, so a failed load almost always means it's stopped, not a flaky
		// network. One retry (instead of the default three) still covers a reload while nodemon is restarting
		// it, and the "couldn't load" message shows after about 2 seconds instead of 7.
		queries: { retry: 1 },
	},
	queryCache: new QueryCache({
		onError: (error, query) => {
			// Only when there's nothing to show yet. If a background refetch fails,
			// the cached data stays on screen and a toast every second would be noise.
			if (query.state.data === undefined) showErrorToast(error);
		},
	}),
	mutationCache: new MutationCache({
		onError: (error) => showErrorToast(error),
	}),
});

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<BrowserRouter>
			<QueryClientProvider client={queryClient}>
				<GlobalStyle />
				<Toaster theme="dark" position="bottom-right" richColors closeButton />
				<App />
			</QueryClientProvider>
		</BrowserRouter>
	</StrictMode>,
);
