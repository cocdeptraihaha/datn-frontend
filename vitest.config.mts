import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    // react-dom chọn build production khi NODE_ENV không phải "test", khiến
    // React.act biến mất và mọi test dùng @testing-library/react đều hỏng.
    env: {
      NODE_ENV: "test",
    },
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
    clearMocks: true,
  },
});
