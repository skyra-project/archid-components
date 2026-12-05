import { defineConfig } from 'tsdown';

// Same layout as the tsup builds (dist/esm/index.js and a bundled index.d.ts); with TypeScript 7 the declarations come
// from tsgo.
export default defineConfig({
	entry: ['src/index.ts', 'src/cli.ts'],
	format: 'esm',
	outDir: 'dist/esm',
	fixedExtension: false,
	platform: 'node',
	target: 'es2024',
	tsconfig: 'src/tsconfig.json',
	dts: true,
	sourcemap: true,
	clean: true
});
