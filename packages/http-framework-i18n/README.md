# `@skyra/http-framework-i18n`

An internationalization layer powered by [`i18next`](https://www.npmjs.com/package/i18next) and
[`@skyra/i18next-backend`](https://www.npmjs.com/package/@skyra/i18next-backend) for
[`@skyra/http-framework`](https://www.npmjs.com/package/@skyra/http-framework).

## Features

- Discover Discord locales and nested JSON namespaces from a directory instead of listing each one in i18next.
- Translate a reply for the guild or the individual user, with a configurable default locale when no match is loaded.
- Localize a whole slash command, including subcommands, options, and choices. Locales without a distinct translation
  are left out so Discord can apply its own fallback.
- Use generated i18next types to catch misspelled keys and missing interpolation arguments in command handlers.

## Usage

### Initialization

```typescript
import { addFormatters, init, load } from '@skyra/http-framework-i18n';

// Load the locales from a directory adjacent to the module:
await load(new URL('/locales', import.meta.url));

// Add formatters, those will be added in `i18next.services.formatter`:
addFormatters(
	{ name: 'uppercase', format: (value) => value.toUpperCase() }, //
	{ name: 'lowercase', format: (value) => value.toLowerCase() }
);

// Initialize backend, may take an object with the options:
// NOTE: The following properties are defined by the `load` method:
//       - `InitOptions.backend.paths`
//       - `InitOptions.ns`
//       - `InitOptions.preload`
//
// Furthermore, the following defaults are applied for convenience:
// - `InitOptions.initAsync`: `false`
// - `InitOptions.interpolation.escapeValue`: `false`
// - `InitOptions.interpolation.skipOnVariables`: `false`
// - `InitOptions.ignoreJSONStructure`: `false`
//
// Passing the aforementioned properties in the options will override the library's defaults.
await init();
```

### Default locale

Command names and descriptions are written in the default locale, which every other locale (and any unsupported one)
falls back to. It is `en-US` unless the `HFX_DEFAULT_LOCALE` environment variable names another locale Discord supports,
such as `es-ES`. It is read when used, so a `.env` file loaded after importing this package applies, and
`getDefaultLocale()` returns it.

### Types

Keys are strings such as `'commands/shared:infoName'`. Generate their types from the default locale with
[`@skyra/i18next-type-generator`](https://www.npmjs.com/package/@skyra/i18next-type-generator), and `t` and the helpers
below check each key, return its value and require its interpolation arguments:

```bash
i18next-type-generator --default-namespace globals src/locales/en-US src/@types/i18next.d.ts
```

Pass the same default namespace to `init({ defaultNS: 'globals' })`: otherwise i18next uses the first namespace `load`
found. Keys of the default namespace can then be used without a prefix. Without a typed default namespace, keys need
one.

Without generated types, keys are plain strings.

### Consumption

```typescript
import { getSupportedLanguageName, getSupportedLanguageT, getSupportedUserLanguageT, getT } from '@skyra/http-framework-i18n';

// Get the name of the supported guild language, falling back to the user's on DMs:
const guildLanguage = getSupportedLanguageName(interaction);

// Get the function to get a translated key:
const t = getT(guildLanguage);
const content = t('commands/shared:invalidInput');

// Or, in one step, for the guild's language (falling back to the user's on DMs) or the user's:
const content = getSupportedLanguageT(interaction)('commands/shared:invalidInput');
const content = getSupportedUserLanguageT(interaction)('commands/math:addResult', { left: 5, right: 10, result: 15 });
```

### Command localization

```typescript
import { localize, localizeChoice, localizeCommand } from '@skyra/http-framework-i18n';
import { ApplicationCommandOptionType } from 'discord-api-types/v10';

// Localize a whole chat input command from a namespace, reading `name`, `description`, `ruleShowDescription`,
// `optionsRuleName`, `optionsRuleChoicesCapitals` and so on:
const data = localizeCommand(
	{
		name: 'automod',
		options: [
			{
				name: 'rule',
				type: ApplicationCommandOptionType.SubcommandGroup,
				options: [{ name: 'show', type: ApplicationCommandOptionType.Subcommand }]
			}
		]
	},
	'commands/automod'
);

// Or build the fields one by one:
const option = { type: ApplicationCommandOptionType.String, ...localize('commands/automod:optionsRule') };
const choice = localizeChoice('commands/automod:optionsRuleChoicesCapitals', 'capitals');
```

Localizations never include the default locale, locales that only fall back to another locale, empty strings, or strings
equal to the default locale's.
