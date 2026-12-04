import { fileURLToPath } from 'node:url';
import { createVitestConfig } from '../../scripts/vitest.config';

// CI runs the tests without building, so the workspace dependencies resolve to their sources instead of dist/:
export default createVitestConfig({
	resolve: {
		alias: {
			'@skyra/i18next-backend': fileURLToPath(new URL('../i18next-backend/src/index.ts', import.meta.url))
		}
	}
});
