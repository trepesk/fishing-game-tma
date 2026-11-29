import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      SESSION_SECRET: "test-secret-test-secret",
      DEV_AUTH: "1",
      ADMIN_IDS: "900000101",
      LOG_LEVEL: "silent",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://bite:bite@localhost:5432/bite_test"
    },
    fileParallelism: false
  }
});
