import { fileURLToPath } from 'node:url';
import { createVitestConfig } from '../../scripts/vitest.config';

// For `yarn test` in this package: the workspace dependencies resolve to their sources instead of dist/, as in the root
// config CI uses:
export default createVitestConfig({
	resolve: {
		alias: {
			'@skyra/i18next-backend': fileURLToPath(new URL('../i18next-backend/src/index.ts', import.meta.url))
		}
	}
});
