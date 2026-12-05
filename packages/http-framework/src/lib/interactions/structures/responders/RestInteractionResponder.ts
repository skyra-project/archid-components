import type { RawFile } from '@discordjs/rest';
import { container } from '@sapphire/pieces';
import type { NonNullObject } from '@sapphire/utilities';
import { Routes } from 'discord-api-types/v10';
import { InteractionResponder } from './InteractionResponder.js';

/**
 * Sends the initial response to Discord's interaction callback endpoint through `container.rest`, for
 * `replyMode: 'rest'`. Discord's HTTP request was already answered with 202.
 *
 * @since 3.0.0
 */
export class RestInteractionResponder extends InteractionResponder {
	#replied = false;

	public get replied() {
		return this.#replied;
	}

	/**
	 * Posts the response to `/interactions/{id}/{token}/callback`. If the request fails, `replied` goes back to `false`,
	 * so another response can be tried.
	 */
	public async send(interaction: InteractionResponder.Target, data: NonNullObject, files?: RawFile[]): Promise<void> {
		if (this.#replied) throw new Error('Cannot send response, the request has already been replied.');

		this.#replied = true;
		try {
			await container.rest.post(Routes.interactionCallback(interaction.id, interaction.token), { body: data, files, auth: false });
		} catch (error) {
			this.#replied = false;
			throw error;
		}
	}
}
