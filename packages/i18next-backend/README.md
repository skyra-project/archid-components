# `@skyra/i18next-backend`

A fast and modern filesystem-based [`i18next`](https://www.npmjs.com/package/i18next) backend for Node.js.

## Features

- Locate each language and namespace with `{{lng}}` and `{{ns}}` in a path or file URL, or provide a function for a
  custom directory layout.
- Share translations across packages by registering multiple paths. Files merge at the top level in registration order,
  so a later file can override a key without replacing the whole namespace.
- Load a namespace even if it exists in only one of the registered paths. If none can be read, i18next receives the
  error rather than an empty resource.

## Usage

```typescript
import { Backend } from '@skyra/i18next-backend';
import i18next from 'i18next';

i18next.use(Backend);

await i18next.init({
	backend: {
		paths: [
			// Using a string:
			'/locales/{{lng}}/{{ns}}.json',
			// Using an URL:
			new URL('/locales/{{lng}}/{{ns}}.json', import.meta.url),
			// Using a function:
			(lng, ns) => `/locales/${lng}/${ns}.json`
		]
	}
	// ... i18next options
});
```
