import { readFileSync } from 'node:fs';
import { defineConfig } from 'tsdown';

const VersionTag = '[VI]{{inject}}[/VI]';
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string };

// Same layout as the tsup builds (dist/esm/index.js and a bundled index.d.ts); with TypeScript 7 the declarations come
// from tsgo. The plugin replaces esbuild-plugin-version-injector, which only works with esbuild.
export default defineConfig({
	entry: ['src/index.ts'],
	format: 'esm',
	outDir: 'dist/esm',
	fixedExtension: false,
	platform: 'node',
	target: 'es2024',
	tsconfig: 'src/tsconfig.json',
	dts: true,
	sourcemap: true,
	clean: true,
	plugins: [
		{
			name: 'version-injector',
			transform(code) {
				// The code does not move across lines, so the existing sourcemap stays valid:
				return code.includes(VersionTag) ? { code: code.replaceAll(VersionTag, version), map: null } : null;
			}
		}
	]
});
