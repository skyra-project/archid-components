import type { LocaleString } from 'discord-api-types/v10';
import type { DefaultNamespace, FlatNamespace, ParseKeysWithoutVariables, TFunction } from 'i18next';

export interface Value<T = string> {
	value: T;
}

export interface Values<T = string> {
	values: readonly T[];
	count: number;
}

export interface Difference<T = string> {
	previous: T;
	next: T;
}

/**
 * Every namespace i18next knows the resources of, from its `ResourceNamespaceMap` (as `@skyra/i18next-type-generator`
 * generates it) or `CustomTypeOptions.resources`. The default namespace goes first when it is one of them, so its keys
 * can also be used without a prefix.
 *
 * @since 2.0.0
 */
export type LocaleNamespaces = DefaultNamespace extends FlatNamespace
	? [DefaultNamespace, ...Exclude<FlatNamespace, DefaultNamespace>[]]
	: readonly FlatNamespace[];

/**
 * A key from any of the {@linkcode LocaleNamespaces} whose value takes no interpolation arguments, such as
 * `commands/shared:infoName`, as the helpers take for names, descriptions and choices. Any string when i18next has no
 * resource types.
 *
 * @since 2.0.0
 */
export type LocaleKey = DefaultNamespace extends FlatNamespace
	? ParseKeysWithoutVariables<LocaleNamespaces>
	: // Without a typed default namespace, i18next would also take every namespace's keys without a prefix:
		Extract<ParseKeysWithoutVariables<LocaleNamespaces>, `${FlatNamespace}:${string}`>;

/**
 * The root of a pair of `${root}Name` and `${root}Description` keys, such as `commands/shared:info` for
 * `commands/shared:infoName` and `commands/shared:infoDescription`, or any string when i18next has no resource types.
 */
export type LocalePrefixKey = string extends LocaleKey ? string : _LocalePrefixKey<LocaleKey>;
type _LocalePrefixKey<Key> = Key extends `${infer Root}Name` ? (`${Root}Description` extends LocaleKey ? Root : never) : never;

/**
 * A `t` that takes a key from any of the {@linkcode LocaleNamespaces}, returning its value and requiring its
 * interpolation arguments, and holds its locale in `lng`.
 *
 * @since 2.0.0
 */
export type LocaleTFunction = TFunction<LocaleNamespaces> & { readonly lng: LocaleString };
