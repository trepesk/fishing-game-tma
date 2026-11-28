import { buildApp } from "./app";
import { startBot } from "./bot";
import { assertConfig, config } from "./config";
import { migrate } from "./migrate";

assertConfig();
const applied = await migrate();
const app = await buildApp();
if (applied.length) app.log.info(`migrations applied: ${applied.join(", ")}`);
await app.listen({ port: config.port, host: "0.0.0.0" });
const bot = await startBot({ info: (m) => app.log.info(m), error: (e) => app.log.error(e) });

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    await bot?.stop();
    await app.close();
    process.exit(0);
  });
}
