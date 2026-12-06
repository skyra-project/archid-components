import { readFileSync } from 'node:fs';
import { defineConfig, type UserConfig } from 'tsdown';
import Replace from 'unplugin-replace/rolldown';

export function createTsdownConfig(options: UserConfig = {}) {
	const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
	return defineConfig({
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
		plugins: [Replace({ values: [{ find: /\[VI]{{inject}}\[\/VI]/, replacement: version }] })],
		...options
	});
}
