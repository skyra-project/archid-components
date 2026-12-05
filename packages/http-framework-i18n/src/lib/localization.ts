import {
	ApplicationCommandOptionType,
	ApplicationCommandType,
	type APIApplicationCommandOption,
	type LocaleString,
	type LocalizationMap,
	type RESTPostAPIChatInputApplicationCommandsJSONBody
} from 'discord-api-types/v10';
import i18next, { type FlatNamespace } from 'i18next';
import { getDefaultLocale, getT, loadedLocales } from './registry.js';
import type { LocaleKey, LocalePrefixKey } from './types.js';

/**
 * Whether the locale's own resources hold the key, ignoring the fallback chain (such as `es-419 → es-ES → en-US`).
 */
function hasOwnValue(key: string, locale: LocaleString): boolean {
	return i18next.exists(key, { lng: locale, fallbackLng: [] });
}

function getDefaultValue(key: LocaleKey): string {
	const locale = getDefaultLocale();
	if (!hasOwnValue(key, locale)) throw new ReferenceError(`Missing ${locale} key "${key}"`);
	return getT(locale)(key);
}

/**
 * Gets the localizations Discord should receive for a key: one per loaded locale whose own resources hold a
 * non-empty string that differs from the default locale's (see {@linkcode getDefaultLocale}). There is never an entry for
 * the default locale, and a locale that only falls back to another one (or to the default) gets none, so Discord shows
 * its own fallback instead of another language labelled as that locale.
 *
 * @since 2.0.0
 * @param key The key to localize.
 * @param defaultValue The default locale's value to compare against, read from the key when omitted.
 * @returns The localizations.
 * @remarks This should be called **strictly** after loading the locales.
 */
export function getLocalizations(key: LocaleKey, defaultValue: string = getDefaultValue(key)): LocalizationMap {
	return collectLocalizations(key, defaultValue, getDefaultLocale());
}

/**
 * The localizations of a key: every loaded locale but `skip` whose own resources hold a non-empty string other than
 * `base`.
 */
function collectLocalizations(key: LocaleKey, base: string, skip: LocaleString | null): LocalizationMap {
	const localizations: LocalizationMap = {};
	for (const locale of loadedLocales) {
		if (locale === skip || !hasOwnValue(key, locale)) continue;

		const value = getT(locale)(key);
		if (value && value !== base) localizations[locale] = value;
	}

	return localizations;
}

/**
 * Builds a localized `name` for command JSON from a key, filtered as in {@linkcode getLocalizations}.
 *
 * @since 2.0.0
 * @param key The key of the name.
 */
export function localizeName(key: LocaleKey): LocalizedName {
	const name = getDefaultValue(key);
	return { name, name_localizations: getLocalizations(key, name) };
}

/**
 * Builds a localized `description` for command JSON from a key, filtered as in {@linkcode getLocalizations}.
 *
 * @since 2.0.0
 * @param key The key of the description.
 */
export function localizeDescription(key: LocaleKey): LocalizedDescription {
	const description = getDefaultValue(key);
	return { description, description_localizations: getLocalizations(key, description) };
}

/**
 * Builds a localized `name` and `description` for command JSON, the plain-JSON counterpart of `applyLocalizedBuilder`.
 *
 * @since 2.0.0
 * @param params The root key, or the keys for the name and description.
 * @remarks With a root key, the keys are `${root}Name` and `${root}Description`.
 */
export function localize(...params: [root: LocalePrefixKey] | [name: LocaleKey, description: LocaleKey]): LocalizedName & LocalizedDescription {
	const [name, description] = params.length === 1 ? [`${params[0]}Name` as LocaleKey, `${params[0]}Description` as LocaleKey] : params;
	return { ...localizeName(name), ...localizeDescription(description) };
}

/**
 * Builds a localized choice for command JSON.
 *
 * @since 2.0.0
 * @param key The key of the choice's name.
 * @param value The choice's value.
 */
export function localizeChoice<V extends string | number>(key: LocaleKey, value: V): LocalizedName & { value: V } {
	return { ...localizeName(key), value };
}

/**
 * Localizes chat input command JSON from a namespace, filling every `name_localizations`, `description`,
 * `description_localizations` and choice name, filtered as in {@linkcode getLocalizations}. Names stay as written, and
 * every locale whose `Name` key differs from the written name gets it as a localization, the default locale included;
 * descriptions and choice names are read from the default locale. Two choices of an option whose values give the same
 * key throw.
 *
 * Keys, relative to `${namespace}:`, unless {@linkcode LocalizeCommandOptions.key} changes them:
 *
 * | Node | Key | Example (`/automod rule show <rule>`) |
 * |---|---|---|
 * | command | `name`, `description` | `name` |
 * | subcommand group or subcommand | the path in camelCase, plus `Name`/`Description` | `ruleName`, `ruleShowDescription` |
 * | other option | `options` and its name in PascalCase, plus `Name`/`Description` | `optionsRuleName` |
 * | choice | the option's key, `Choices` and the value in PascalCase | `optionsRuleChoicesCapitals` |
 *
 * @since 2.0.0
 * @param data The command, with choices given as their values.
 * @param namespace The namespace holding the command's keys, such as `commands/automod`.
 * @param options The options.
 * @returns The localized command JSON.
 */
export function localizeCommand(
	data: LocalizableCommand,
	namespace: FlatNamespace,
	options: LocalizeCommandOptions = {}
): RESTPostAPIChatInputApplicationCommandsJSONBody {
	const key = options.key ?? defaultKey;
	const { options: children, ...rest } = data;
	return {
		...rest,
		type: ApplicationCommandType.ChatInput,
		...localizeNode(data, '', namespace),
		...(children && { options: children.map((child) => localizeOption(child, [], namespace, key)) })
	} as RESTPostAPIChatInputApplicationCommandsJSONBody;
}

function localizeOption(option: LocalizableOption, parents: readonly string[], namespace: string, key: KeyFunction): APIApplicationCommandOption {
	const path = [...parents, option.name];
	const base = key(option, path);
	const { choices, options: children, ...rest } = option;

	const choiceKeys = new Map<string, string | number>();
	const choiceKey = (value: string | number) => {
		const choice = `${namespace}:${base}Choices${pascalCase(String(value))}`;
		const previous = choiceKeys.get(choice);
		if (previous !== undefined) {
			throw new RangeError(`The choices ${JSON.stringify(previous)} and ${JSON.stringify(value)} of ${path.join(' ')} both read "${choice}"`);
		}

		choiceKeys.set(choice, value);
		return choice as LocaleKey;
	};

	return {
		...rest,
		...localizeNode(option, base, namespace),
		...(choices && { choices: choices.map((value) => localizeChoice(choiceKey(value), value)) }),
		...(children && { options: children.map((child) => localizeOption(child, path, namespace, key)) })
	} as APIApplicationCommandOption;
}

function localizeNode(node: { name: string }, base: string, namespace: string) {
	const field = (suffix: 'Name' | 'Description') => `${namespace}:${base ? `${base}${suffix}` : suffix.toLowerCase()}` as LocaleKey;
	return {
		name: node.name,
		// The name is the written one, not the default locale's, so the default locale may need a localization too:
		name_localizations: collectLocalizations(field('Name'), node.name, null),
		...localizeDescription(field('Description'))
	};
}

function defaultKey(option: LocalizableOption, path: readonly string[]): string {
	if (option.type === ApplicationCommandOptionType.Subcommand || option.type === ApplicationCommandOptionType.SubcommandGroup) {
		const key = path.map(pascalCase).join('');
		return key.charAt(0).toLowerCase() + key.slice(1);
	}

	return `options${pascalCase(option.name)}`;
}

function pascalCase(value: string) {
	return value
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean)
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join('');
}

export interface LocalizedName {
	name: string;
	name_localizations: LocalizationMap;
}

export interface LocalizedDescription {
	description: string;
	description_localizations: LocalizationMap;
}

/**
 * A command option as written before localization: its name, type and other fields, with choices given as values and
 * no description.
 *
 * @since 2.0.0
 */
export interface LocalizableOption {
	name: string;
	type: ApplicationCommandOptionType;
	choices?: readonly (string | number)[];
	options?: readonly LocalizableOption[];
	[field: string]: unknown;
}

/**
 * A chat input command as written before localization.
 *
 * @since 2.0.0
 */
export interface LocalizableCommand {
	name: string;
	options?: readonly LocalizableOption[];
	[field: string]: unknown;
}

/**
 * Builds an option's key (without the namespace or the `Name`/`Description` suffix).
 *
 * @param option The option.
 * @param path The names from the command's first option down to this one.
 */
export type KeyFunction = (option: LocalizableOption, path: readonly string[]) => string;

export interface LocalizeCommandOptions {
	/**
	 * Builds each option's key; the default is described in {@linkcode localizeCommand}.
	 */
	key?: KeyFunction;
}
