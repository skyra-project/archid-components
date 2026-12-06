import { fileURLToPath } from 'node:url';
import { createVitestConfig } from './scripts/vitest.config';

// CI runs the tests from here without building, so workspace packages imported by other packages' tests resolve to
// their sources instead of dist/:
export default createVitestConfig({
	resolve: {
		alias: {
			'@skyra/env-utilities': fileURLToPath(new URL('packages/env-utilities/src/index.ts', import.meta.url)),
			'@skyra/i18next-backend': fileURLToPath(new URL('packages/i18next-backend/src/index.ts', import.meta.url)),
			'@skyra/safe-fetch': fileURLToPath(new URL('packages/safe-fetch/src/index.ts', import.meta.url))
		}
	}
});
