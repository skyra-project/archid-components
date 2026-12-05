import type { LocaleString } from 'discord-api-types/v10';
import { getT } from './registry.js';

/**
 * Reads a key as a string, for the names and descriptions the helpers handle, which take no interpolation arguments.
 * Not exported from the package.
 */
export function translate(locale: LocaleString, key: string): string {
	return (getT(locale) as unknown as (key: string) => string)(key);
}
