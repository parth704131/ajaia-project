import { createApp } from "./app.js";
import { closeDatabase } from "./db/client.js";
import { createCollaborationServer } from "./infrastructure/collaboration/hocuspocus.server.js";

const port = Number(process.env.PORT ?? 3002);
const app = createApp();

const httpServer = app.listen(port, () => {
  console.log(`Ajaia Docs API listening on http://localhost:${port}`);
});

const collaborationServer = createCollaborationServer();
await collaborationServer.listen();
console.log(`Ajaia collaboration server listening on ${collaborationServer.webSocketURL}`);

async function shutdown() {
  await new Promise<void>((resolve, reject) => {
    httpServer.close((error) => (error ? reject(error) : resolve()));
  });
  await collaborationServer.destroy();
  await closeDatabase();
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
