import { fileURLToPath } from 'node:url';
import { createVitestConfig } from '../../scripts/vitest.config';

// For `yarn test` in this package: the workspace dependencies resolve to their sources instead of dist/, as in the root
// config CI uses:
export default createVitestConfig({
	resolve: {
		alias: {
			'@skyra/env-utilities': fileURLToPath(new URL('../env-utilities/src/index.ts', import.meta.url)),
			'@skyra/safe-fetch': fileURLToPath(new URL('../safe-fetch/src/index.ts', import.meta.url))
		}
	}
});
