import { esbuildPluginVersionInjector } from 'esbuild-plugin-version-injector';
import { createVitestConfig } from '../../scripts/vitest.config';

export default createVitestConfig({
	plugins: [esbuildPluginVersionInjector()]
});
