import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { routes } from "./routes/index.ts";
import { checkAutoBackup } from "./utils/backup.ts";

const PORT = 3001;
const AUTO_BACKUP_CHECK_INTERVAL_MS = 60 * 60 * 1000;

const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(
	cors({
		origin: ["http://localhost:5173", "http://localhost:5174"],
	}),
);
app.use("/api", routes);

app.get("/", (_: Request, res: Response) => {
	res.send("Animulog Server");
});

app.use("/api", (request: Request, response: Response) => {
	response.status(404).json({ message: `No route for ${request.method} ${request.originalUrl}` });
});

app.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
	if (response.headersSent) return next(error);

	const bodyParserErrorType = typeof error === "object" && error !== null && "type" in error ? error.type : null;

	if (bodyParserErrorType === "entity.parse.failed") {
		return response.status(400).json({ message: "Request body must be valid JSON" });
	}
	if (bodyParserErrorType === "entity.too.large") {
		return response.status(413).json({ message: "Request body is too large (limit 10 MB)" });
	}

	console.error(error);
	response.status(500).json({ message: "Internal server error" });
});

app.listen(PORT, () => console.log(`Animulog Server running on http://localhost:${PORT}`));

checkAutoBackup();
setInterval(checkAutoBackup, AUTO_BACKUP_CHECK_INTERVAL_MS);
