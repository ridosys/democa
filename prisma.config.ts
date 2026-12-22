import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Migration advisory locks need a stable PostgreSQL session. Keep the
// application on its pooled URL and use Neon's direct endpoint for the CLI.
function migrationUrl() {
  if (process.env.DATABASE_URL_UNPOOLED) return process.env.DATABASE_URL_UNPOOLED;
  const source = env("DATABASE_URL");
  const url = new URL(source);
  if (!url.hostname.endsWith(".neon.tech") || !url.hostname.includes("-pooler.")) {
    return source;
  }
  url.hostname = url.hostname.replace("-pooler.", ".");
  return url.href;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: migrationUrl(),
  },
});
