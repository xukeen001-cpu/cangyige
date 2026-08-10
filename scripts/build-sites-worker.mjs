import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const distRoot = resolve(projectRoot, "dist");
const serverRoot = resolve(projectRoot, "server");
const generatedAssetsPath = resolve(serverRoot, "sites-assets.generated.mjs");
const outputDirectory = resolve(distRoot, "server");
const textExtensions = new Set([".html", ".js", ".css", ".json", ".webmanifest", ".svg", ".txt", ".xml"]);
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      if (path !== outputDirectory) files.push(...await listFiles(path));
    } else if (entry.name !== "_headers") {
      files.push(path);
    }
  }
  return files;
}

const assets = {};
for (const filePath of await listFiles(distRoot)) {
  const extension = extname(filePath).toLowerCase();
  const publicPath = `/${relative(distRoot, filePath).split(sep).join("/")}`;
  const content = await readFile(filePath);
  assets[publicPath] = {
    type: mimeTypes[extension] || "application/octet-stream",
    encoding: textExtensions.has(extension) ? "utf8" : "base64",
    body: textExtensions.has(extension) ? content.toString("utf8") : content.toString("base64"),
  };
}

await mkdir(outputDirectory, { recursive: true });
await writeFile(generatedAssetsPath, `export const STATIC_ASSETS = ${JSON.stringify(assets)};\n`, "utf8");
try {
  await build({
    entryPoints: [resolve(serverRoot, "sites-worker-entry.mjs")],
    outfile: resolve(outputDirectory, "index.js"),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    minify: true,
    legalComments: "none",
  });
} finally {
  await rm(generatedAssetsPath, { force: true });
}

await mkdir(resolve(distRoot, ".openai"), { recursive: true });
await cp(resolve(projectRoot, ".openai", "hosting.json"), resolve(distRoot, ".openai", "hosting.json"));
await cp(resolve(projectRoot, "drizzle"), resolve(distRoot, ".openai", "drizzle"), { recursive: true });
