import type { AsyncResult, Result } from '@sapphire/result';

const pending = new WeakMap<object, PromiseLike<Result<unknown, unknown>>[]>();

/**
 * Records a response sent for an interaction, so the router can report it once the handler finishes, even when the
 * handler neither awaits nor returns it.
 *
 * @param interaction The interaction the response belongs to.
 * @param result The response.
 * @returns The same response.
 */
export function trackResponse<T, E>(interaction: object, result: AsyncResult<T, E>): AsyncResult<T, E> {
	const list = pending.get(interaction);
	if (list) list.push(result);
	else pending.set(interaction, [result]);
	return result;
}

/**
 * Waits for every response recorded for an interaction, including those started while waiting.
 *
 * @param interaction The interaction.
 * @returns The errors of the responses that failed, in the order they were sent.
 */
export async function settleResponses(interaction: object): Promise<unknown[]> {
	const errors: unknown[] = [];
	for (let list = pending.get(interaction); list; list = pending.get(interaction)) {
		pending.delete(interaction);
		for (const result of await Promise.all(list)) {
			if (result.isErr()) errors.push(result.unwrapErr());
		}
	}

	return errors;
}
