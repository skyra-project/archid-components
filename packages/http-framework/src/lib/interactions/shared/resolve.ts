import { isJSONEncodable, type JSONEncodable } from '@discordjs/util';

/**
 * Command data as accepted by the registration decorators: the `discord-api-types` JSON, an object with `toJSON()`
 * (such as a builder instance from an app's own `@discordjs/builders`), or a function without parameters returning
 * either, which is called when the command is constructed (after the app has, for example, loaded its locales).
 */
export type LazyResolvable<Data, Resolved = Data> = Data | JSONEncodable<Resolved> | (() => Data | JSONEncodable<Resolved>);

/**
 * Resolves {@link LazyResolvable} data into its JSON.
 *
 * @param data The data to resolve.
 * @returns The resolved JSON.
 * @throws A `TypeError` if `data` is a function that takes parameters (a 2.x builder callback).
 */
export function resolveData<Data, Resolved>(data: LazyResolvable<Data, Resolved>): Data | Resolved {
	if (typeof data === 'function') {
		if (data.length !== 0) {
			throw new TypeError(
				'Builder callbacks are not supported since @skyra/http-framework v3: pass the JSON data, an object with toJSON(), or a function without parameters returning either'
			);
		}

		data = (data as () => Data | JSONEncodable<Resolved>)();
	}

	return isJSONEncodable(data) ? data.toJSON() : (data as Data);
}
