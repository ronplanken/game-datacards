import { defineConfig } from "vite";
import mdx from "@mdx-js/rollup";
import remarkGfm from "remark-gfm";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import path from "path";
import fs from "fs";
import { execSync } from "child_process";
import { UMAMI_BEFORE_SEND_SCRIPT } from "./src/Helpers/umamiBeforeSend.js";

const packageJson = JSON.parse(fs.readFileSync("./package.json", "utf-8"));
const buildId = Date.now().toString(36);

const usePremiumPackage = process.env.VITE_USE_PREMIUM_PACKAGE === "true";

const shortSha = (sha) =>
  typeof sha === "string" && /^[0-9a-f]{7,40}$/i.test(sha.trim()) ? sha.trim().slice(0, 7) : null;

function gitSha(cwd) {
  try {
    return shortSha(execSync("git rev-parse HEAD", { cwd, stdio: ["ignore", "pipe", "ignore"] }).toString());
  } catch {
    return null;
  }
}

function getCommit() {
  return shortSha(process.env.CF_PAGES_COMMIT_SHA) || gitSha(__dirname) || "unknown";
}

function getPremiumCommit(premiumSrcPath) {
  let lock = "";
  try {
    lock = fs.readFileSync(path.resolve(__dirname, "yarn.lock"), "utf-8");
  } catch {
    lock = "";
  }
  const entry = lock.split(/\n(?=\S)/).find((block) => block.includes("@gdc/premium@"));
  const resolved = entry?.match(/resolved\s+"[^"]*#([0-9a-f]{7,40})"/i);
  const premiumRoot = path.resolve(premiumSrcPath, "..");
  const checkoutSha = fs.existsSync(path.join(premiumRoot, ".git")) ? gitSha(premiumRoot) : null;
  return shortSha(resolved?.[1]) || checkoutSha || "unknown";
}

const mainAppSrc = path.resolve(__dirname, "src");

// Detect premium package location and resolve symlinks for consistent path matching
function getPremiumPackagePath() {
  const nodeModulesPath = path.resolve(__dirname, "node_modules/@gdc/premium/src");
  const linkedPath = path.resolve(__dirname, "../gdc-premium/src");

  if (fs.existsSync(nodeModulesPath)) {
    // Resolve symlinks to get the actual path (important for yarn link scenarios)
    try {
      return fs.realpathSync(nodeModulesPath);
    } catch {
      return nodeModulesPath;
    }
  }
  return linkedPath;
}

const premiumPackagePath = getPremiumPackagePath();

// Plugin to write version.json to build output and serve it during dev
function versionJsonPlugin() {
  const versionData = JSON.stringify({ version: packageJson.version, buildId });

  return {
    name: "version-json",
    configureServer(server) {
      server.middlewares.use("/version.json", (_req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.end(versionData);
      });
    },
    writeBundle({ dir }) {
      fs.writeFileSync(path.resolve(dir, "version.json"), versionData);
    },
    transformIndexHtml(html) {
      return html
        .replaceAll("__APP_VERSION__", packageJson.version)
        .replace("__UMAMI_BEFORE_SEND__", UMAMI_BEFORE_SEND_SCRIPT);
    },
  };
}

// Plugin to resolve imports from gdc-premium to main app's src and node_modules
function premiumPackageResolver() {
  const extensions = ["", ".js", ".jsx", ".ts", ".tsx", ".png", ".jpg", ".svg", "/index.js", "/index.jsx"];

  function fileExists(basePath) {
    for (const ext of extensions) {
      if (fs.existsSync(basePath + ext)) {
        return basePath + ext;
      }
    }
    return null;
  }

  return {
    name: "premium-package-resolver",
    enforce: "pre",
    resolveId(source, importer) {
      // Only process imports from the premium package
      // Check for both local path (gdc-premium) and npm path (@gdc/premium)
      const isFromPremium = importer && (importer.includes("gdc-premium") || importer.includes("@gdc/premium"));
      if (!isFromPremium) {
        return null;
      }

      // Handle relative imports
      if (source.startsWith("..") || source.startsWith("./")) {
        const importerDir = path.dirname(importer);
        const resolvedPath = path.resolve(importerDir, source);

        // Check if file exists in gdc-premium
        const existsInPremium = fileExists(resolvedPath);
        if (existsInPremium) {
          return null; // Let Vite handle it normally
        }

        // File doesn't exist in gdc-premium, try to find it in main app
        const relativeToPremium = path.relative(premiumPackagePath, resolvedPath);
        const mainAppPath = path.resolve(mainAppSrc, relativeToPremium);
        const existsInMainApp = fileExists(mainAppPath);

        if (existsInMainApp) {
          return existsInMainApp;
        }
      }

      // Handle bare module imports (npm packages) - resolve from main app's context
      if (!source.startsWith(".") && !source.startsWith("/")) {
        // Use Vite's resolver with main app as the importer context
        return this.resolve(source, mainAppSrc + "/index.jsx", { skipSelf: true });
      }

      return null;
    },
  };
}

export default defineConfig({
  plugins: [
    { enforce: "pre", ...mdx({ providerImportSource: "@mdx-js/react", remarkPlugins: [remarkGfm] }) },
    react({ include: /\.(jsx|js|mdx|md)$/ }),
    nodePolyfills({
      include: ["stream", "timers", "buffer", "util", "events"],
      globals: { process: true, Buffer: true },
    }),
    versionJsonPlugin(),
    ...(usePremiumPackage ? [premiumPackageResolver()] : []),
  ],
  resolve: {
    alias: [
      // Force all react imports to use the same instance
      { find: "react", replacement: path.resolve("./node_modules/react") },
      { find: "react-dom", replacement: path.resolve("./node_modules/react-dom") },
      // Premium package alias - matches any relative path ending in /Premium
      // e.g., ./Premium, ../Premium, ../../Premium, etc.
      ...(usePremiumPackage ? [{ find: /^(\.\.?\/)+Premium$/, replacement: "@gdc/premium" }] : []),
    ],
    dedupe: ["react", "react-dom", "@gdc/premium"],
  },
  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
      },
    },
  },
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: "build",
    commonjsOptions: {
      include: [/node_modules/, /gdc-premium/],
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom", "lucide-react", "uuid"],
  },
  define: {
    "import.meta.env.VITE_VERSION": JSON.stringify(packageJson.version),
    "import.meta.env.VITE_BUILD_ID": JSON.stringify(buildId),
    "import.meta.env.VITE_COMMIT": JSON.stringify(getCommit()),
    "import.meta.env.VITE_PREMIUM_COMMIT": JSON.stringify(
      usePremiumPackage ? getPremiumCommit(premiumPackagePath) : "",
    ),
    "import.meta.env.VITE_EDITION": JSON.stringify(usePremiumPackage ? "premium" : "community"),
  },
});
