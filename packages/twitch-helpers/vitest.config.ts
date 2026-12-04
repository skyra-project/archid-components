import { fileURLToPath } from 'node:url';
import { createVitestConfig } from '../../scripts/vitest.config';

// CI runs the tests without building, so the workspace dependencies resolve to their sources instead of dist/:
export default createVitestConfig({
	resolve: {
		alias: {
			'@skyra/env-utilities': fileURLToPath(new URL('../env-utilities/src/index.ts', import.meta.url)),
			'@skyra/safe-fetch': fileURLToPath(new URL('../safe-fetch/src/index.ts', import.meta.url))
		}
	}
});
