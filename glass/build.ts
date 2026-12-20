/** Bundles the glass into public/glass.js, and records the hash of the one style element it adds, so the security policy can allow exactly that text. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { build, type PluginBuild } from 'esbuild';

const here = import.meta.dirname, common = { bundle: true, format: 'esm', jsx: 'automatic', jsxImportSource: 'preact', target: 'es2022', alias: { react: 'preact/compat', 'react-dom': 'preact/compat' }, define: { 'process.env.NODE_ENV': '"production"' } } as const;
/** The island compiles the kit's shaders ahead of time. The kit keeps them to itself, so they are exported here and its files stay as published. */
const shaders = { name: 'shaders', setup: (b: PluginBuild) => b.onLoad({ filter: /liquid-glass\/engine\.ts$/ }, ({ path }) => ({ loader: 'ts', contents: `${readFileSync(path, 'utf8')}\nexport { VERTEX, FRAGMENT, MIX };` })) };
const out = await build({ ...common, plugins: [shaders], minify: true, legalComments: 'none', banner: { js: '/* Liquid Glass UI (MIT, github.com/bilalgursen/liquid-glass) and Preact (MIT). Built by glass/build.ts. */' }, entryPoints: [`${here}/island.tsx`], outfile: `${here}/../public/glass.js`, metafile: true });
const css = await build({ ...common, stdin: { contents: "export { GLASS_CSS } from './liquid-glass/glass-layer'", resolveDir: here, loader: 'ts' }, write: false });
const { GLASS_CSS } = await import(`data:text/javascript;base64,${Buffer.from(css.outputFiles[0]!.contents).toString('base64')}`);
writeFileSync(`${here}/../src/glass-hash.ts`, `/** Written by glass/build.ts. */\nexport const GLASS_STYLE = 'sha256-${createHash('sha256').update(GLASS_CSS).digest('base64')}';\n`);
console.log(Object.entries(out.metafile.outputs).map(([k, v]) => `${k} ${Math.round(v.bytes / 1024)} KB`).join('\n'));
