import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    api: {
      name: "sound rentals api",
      source: "api/src/index.ts",
    },
  },
});
