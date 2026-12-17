import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({ baseDirectory: __dirname });

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      ".next/**",
      ".next-dev/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "prisma/generated/**",
      "next-env.d.ts",
      "ticketvault/**",
    ],
  },
];

export default eslintConfig;
