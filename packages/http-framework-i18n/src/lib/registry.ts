import type { PathLike } from 'node:fs';
import { opendir } from 'node:fs/promises';
import { join } from 'node:path';
import { Collection } from '@discordjs/collection';
import { Backend } from '@skyra/i18next-backend';
import { Locale, type LocaleString } from 'discord-api-types/v10';
import i18next, { getFixedT, type InitOptions } from 'i18next';
import type { LocaleNamespaces, LocaleTFunction } from './types.js';

i18next.use(Backend);

export const supportedLanguages = new Set(Object.values(Locale)) as ReadonlySet<LocaleString>;
export function isSupportedDiscordLocale(language: string): language is LocaleString {
	return supportedLanguages.has(language as LocaleString);
}

/**
 * Gets the default locale: the one command names and descriptions are written in, and the one every locale, as well as
 * any unsupported one, falls back to. It is `HFX_DEFAULT_LOCALE`, read on every call so an `.env` file loaded after
 * importing this package applies, or `en-US`.
 *
 * @since 2.0.0
 * @throws {TypeError} When `HFX_DEFAULT_LOCALE` is not a locale Discord supports.
 */
export function getDefaultLocale(): LocaleString {
	const locale = process.env.HFX_DEFAULT_LOCALE;
	if (!locale) return 'en-US';
	if (isSupportedDiscordLocale(locale)) return locale;
	throw new TypeError(`HFX_DEFAULT_LOCALE must be a locale Discord supports, received "${locale}"`);
}

export const loadedLocales = new Set<LocaleString>();
export const loadedNamespaces = new Set<string>();
export const loadedPaths = new Set<string>();
export const loadedFormatters: Formatter[] = [];

export interface Formatter {
	name: string;
	format: (value: any, lng: string | undefined, options: any) => string;
}

export function addFormatters(...formatters: readonly Formatter[]): void {
	loadedFormatters.push(...formatters);
}

export async function init(options?: InitOptions) {
	const defaultLocale = getDefaultLocale();
	if (!loadedLocales.has(defaultLocale)) {
		process.emitWarning('Missing default locale', {
			code: 'MISSING_DEFAULT_LOCALE',
			detail: `'${defaultLocale}' was not loaded, so interactions that fall back to it will throw. Load it, or set HFX_DEFAULT_LOCALE to a loaded locale.`
		});
	}

	await i18next.init({
		backend: { paths: [...loadedPaths] },
		ns: [...loadedNamespaces],
		preload: [...loadedLocales],
		initAsync: false,
		ignoreJSONStructure: false,
		fallbackLng: {
			'es-419': [...new Set(['es-ES', defaultLocale])],
			default: [defaultLocale]
		},
		...options,
		interpolation: {
			escapeValue: false,
			skipOnVariables: false,
			...options?.interpolation
		}
	});

	for (const { name, format } of loadedFormatters) {
		i18next.services.formatter!.add(name, format);
	}
}

export async function load(directory: PathLike) {
	const dir = await opendir(directory);
	for await (const entry of dir) {
		// If the entry is not a directory, skip:
		if (!entry.isDirectory()) continue;

		// If the locale is not supported by Discord, emit a warning and skip:
		if (!isSupportedDiscordLocale(entry.name)) {
			process.emitWarning('Unsupported Discord locale', {
				code: 'UNSUPPORTED_LOCALE',
				detail: `'${entry.name}' is not assignable to type LocaleString`
			});
			continue;
		}

		// Load the directory:
		loadedLocales.add(entry.name);
		await loadLocale(join(dir.path, entry.name), '');
	}

	loadedPaths.add(join(dir.path, '{{lng}}', '{{ns}}.json'));
}

async function loadLocale(directory: string, ns: string) {
	const dir = await opendir(directory);
	for await (const entry of dir) {
		if (entry.isDirectory()) {
			await loadLocale(join(dir.path, entry.name), `${ns}${entry.name}/`);
		} else if (entry.isFile() && entry.name.endsWith('.json')) {
			loadedNamespaces.add(`${ns}${entry.name.slice(0, -5)}`);
		}
	}
}

const fixedCache = new Collection<LocaleString, LocaleTFunction>();
export function getT(locale: LocaleString): LocaleTFunction {
	if (!loadedLocales.has(locale)) throw new ReferenceError(`Invalid language (${locale})`);
	// `getFixedT` sets `lng` already, its types don't say so:
	return fixedCache.ensure(locale, () => Object.assign(getFixedT<LocaleNamespaces>(locale), { lng: locale }));
}
