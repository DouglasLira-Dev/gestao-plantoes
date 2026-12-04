const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  // Bloco 1 — ignora diretórios/arquivos irrelevantes
  {
    ignores: [
      "node_modules/**",
      "prisma/migrations/**",
      "coverage/**",
      "*.db",
      "prisma/*.db",
    ],
  },

  // Bloco 2 — regras recomendadas do ESLint
  js.configs.recommended,

  // Bloco 3 — configuração customizada (CommonJS + Node)
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      // Qualidade (pegam bugs reais)
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-undef": "error",
      "no-unreachable": "error",
      "no-throw-literal": "error",
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
      // Console: erro e warn são ok, log é aviso
      "no-console": ["warn", { allow: ["error", "warn"] }],
    },
  },

  // Bloco 4 — overrides para testes
  {
    files: ["tests/**/*.js"],
    rules: {
      "no-console": "off",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
];