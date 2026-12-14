import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx,js,jsx,mjs}", "tests/**/*.{ts,tsx,js,jsx,mjs}"],
    ignores: [
      "src/lib/supabase/admin.ts",
      "src/modules/**/audit*.ts",
      "src/modules/**/scoring*.ts",
      "src/modules/**/account-deletion*.ts",
      "supabase/seed/**",
      "tests/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/lib/supabase/admin",
                "@/lib/supabase/admin.*",
                "**/lib/supabase/admin",
                "**/lib/supabase/admin.*",
                "**/supabase/admin",
                "**/supabase/admin.*",
                "./admin",
                "../admin",
              ],
              message:
                "src/lib/supabase/admin.ts may only be imported by seed, audit, scoring, account-deletion, or test helper code (AD-8).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/components/ui/sidebar.tsx"],
    rules: {
      "react-hooks/purity": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
