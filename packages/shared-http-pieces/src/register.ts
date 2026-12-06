import './commands/_load.js';
import './listeners/_load.js';
import { load } from '@skyra/http-framework-i18n';

await load(new URL('../src/locales', import.meta.url));
