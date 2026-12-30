// Runs a React / TypeScript project from the Studio inside a sandboxed iframe.
// Sources are compiled here with Sucrase; npm packages load from esm.sh.
import { transform } from "sucrase";

const REACT = "19.2.0";
const SCRIPT = /\.(tsx|ts|jsx|js|mjs)$/i;
const ENTRY_NAMES = ["src/main", "src/index", "main", "index", "src/App", "App", "src/app", "app"];

export interface ProjectFile {
  path: string;
  content: string;
}

const esm = (spec: string): string => {
  const [first, second, ...rest] = spec.split("/");
  const scoped = spec.startsWith("@");
  const name = scoped ? `${first}/${second}` : first;
  const sub = (scoped ? rest : [second, ...rest].filter(Boolean)).join("/");
  const tail = sub ? `/${sub}` : "";
  if (name === "react") return `https://esm.sh/react@${REACT}${tail}`;
  if (name === "react-dom") return `https://esm.sh/react-dom@${REACT}${tail}?deps=react@${REACT}`;
  return `https://esm.sh/${name}${tail}?deps=react@${REACT},react-dom@${REACT}`;
};

function resolve(from: string, spec: string, files: Map<string, string>): string | null {
  let parts: string[];
  if (spec.startsWith("@/")) parts = ["src", ...spec.slice(2).split("/")];
  else if (spec.startsWith("/")) parts = spec.slice(1).split("/");
  else parts = [...from.split("/").slice(0, -1), ...spec.split("/")];
  const out: string[] = [];
  for (const p of parts) {
    if (p === "..") out.pop();
    else if (p && p !== ".") out.push(p);
  }
  const base = out.join("/");
  const tries = [base, ...["tsx", "ts", "jsx", "js", "json", "css"].map((e) => `${base}.${e}`), ...["tsx", "ts", "jsx", "js"].map((e) => `${base}/index.${e}`)];
  return tries.find((t) => files.has(t)) ?? null;
}

const inline = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export function buildReactDoc(project: ProjectFile[], openPath: string): string {
  const files = new Map(project.map((f) => [f.path, f.content]));
  const entry =
    ENTRY_NAMES.flatMap((n) => ["tsx", "jsx", "ts", "js"].map((e) => `${n}.${e}`)).find((p) => files.has(p)) ??
    (/\.(tsx|jsx)$/i.test(openPath) ? openPath : project.find((f) => /\.(tsx|jsx)$/i.test(f.path))?.path);
  if (!entry) throw new Error("No React entry file. Add App.tsx or main.tsx.");

  const modules: Record<string, { code: string; map: Record<string, string> }> = {};
  const styles: string[] = [];
  const external = new Set(["react", "react-dom/client"]);
  const queue = [entry];
  while (queue.length) {
    const path = queue.pop()!;
    if (modules[path]) continue;
    const source = files.get(path)!;
    if (/\.css$/i.test(path)) {
      // Tailwind's own import is handled by the browser build added below.
      styles.push(source.replace(/@import\s+["']tailwindcss["'];?/g, ""));
      modules[path] = { code: "", map: {} };
      continue;
    }
    if (/\.json$/i.test(path)) {
      modules[path] = { code: `module.exports = ${source}`, map: {} };
      continue;
    }
    if (!SCRIPT.test(path)) {
      modules[path] = { code: `module.exports = ${JSON.stringify(source)}`, map: {} };
      continue;
    }
    let code: string;
    try {
      code = transform(source, {
        transforms: /\.tsx$/i.test(path) ? ["typescript", "jsx", "imports"] : /\.ts$/i.test(path) ? ["typescript", "imports"] : ["jsx", "imports"],
        jsxRuntime: "automatic",
        production: true,
        filePath: path,
      }).code;
    } catch (err) {
      throw new Error(`${path}: ${err instanceof Error ? err.message : err}`);
    }
    const map: Record<string, string> = {};
    for (const [, spec] of code.matchAll(/require\(['"]([^'"]+)['"]\)/g)) {
      const local = spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("@/");
      if (!local) {
        external.add(spec);
        continue;
      }
      const target = resolve(path, spec, files);
      if (!target) throw new Error(`${path} imports "${spec}", which is not in the project.`);
      map[spec] = target;
      queue.push(target);
    }
    modules[path] = { code, map };
  }

  const tailwind = project.some((f) => /className=|tailwindcss/.test(f.content))
    ? `<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>`
    : "";
  const urls = Object.fromEntries([...external].filter((s) => !/\.css$/i.test(s)).map((s) => [s, esm(s)]));

  return `<!doctype html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
${tailwind}<style>${styles.join("\n").replace(/<\/style/gi, "<\\/style")}</style></head><body><div id="root"></div>
<script type="module">
const fail = (e) => parent.postMessage({ type: "skydive-preview-error", message: String((e && e.message) || e) }, "*");
addEventListener("error", (e) => fail(e.message));
addEventListener("unhandledrejection", (e) => fail(e.reason));
const modules = ${inline(modules)};
const urls = ${inline(urls)};
const external = {};
const cache = {};
function load(path) {
  if (cache[path]) return cache[path].exports;
  const module = (cache[path] = { exports: {} });
  const { code, map } = modules[path];
  const require = (spec) => (map[spec] ? load(map[spec]) : external[spec] || {});
  new Function("require", "module", "exports", code)(require, module, module.exports);
  return module.exports;
}
try {
  await Promise.all(Object.entries(urls).map(async ([spec, url]) => {
    const ns = await import(url);
    external[spec] = { ...ns, default: ns.default ?? ns, __esModule: true };
  }));
  const main = load(${inline(entry)});
  const root = document.getElementById("root");
  if (!root.hasChildNodes() && typeof main.default === "function") {
    external["react-dom/client"].createRoot(root).render(external.react.createElement(main.default));
  }
} catch (e) { fail(e); }
</script></body></html>`;
}
