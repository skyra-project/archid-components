import type { RawFile, REST } from '@discordjs/rest';
import { container } from '@sapphire/pieces';
import { Routes, type APIInteraction } from 'discord-api-types/v10';
import { EventEmitter } from 'node:events';
import type { ServerResponse } from 'node:http';
import { HttpCodes } from './HttpCodes.js';

/**
 * The response to an interaction received from the gateway, standing in for the HTTP response: the first response is
 * sent as `POST /interactions/{id}/{token}/callback`.
 *
 * It keeps the part of {@linkcode ServerResponse} that the framework and its listeners use (`statusCode`,
 * `writableEnded`, `closed`, `setHeader()`, `end()` and the `close` event), so a status other than 200 means the
 * framework did not answer (unknown command or handler, or an error with `httpReplyOnError`) and nothing is sent;
 * Discord then shows the interaction as failed, as it does for an HTTP error status.
 *
 * @since 3.0.0
 */
export class GatewayResponse extends EventEmitter<{ close: [] }> {
	/**
	 * The status the framework set; only 200 sends a response.
	 */
	public statusCode: number = HttpCodes.OK;

	/**
	 * Whether the response was sent or abandoned.
	 */
	public writableEnded = false;

	/**
	 * Whether the response finished, successfully or not.
	 */
	public closed = false;

	readonly #rest: REST;
	readonly #interaction: Pick<APIInteraction, 'id' | 'token'>;

	public constructor(rest: REST, interaction: Pick<APIInteraction, 'id' | 'token'>) {
		super();
		this.#rest = rest;
		this.#interaction = interaction;
	}

	/**
	 * Headers do not apply to a gateway response; kept for code written against {@linkcode ServerResponse}.
	 */
	public setHeader(_name: string, _value: number | string | readonly string[]): this {
		return this;
	}

	/**
	 * Sends the first response, as multipart when files are given.
	 *
	 * @param body The interaction response.
	 * @param files The files to attach, if any.
	 * @returns A promise that rejects with Discord's error if the response was refused.
	 */
	public async send(body: object, files?: readonly RawFile[]): Promise<void> {
		if (this.writableEnded) throw new Error('Cannot send response, the request has already been replied.');
		this.writableEnded = true;

		try {
			await this.#rest.post(Routes.interactionCallback(this.#interaction.id, this.#interaction.token), {
				body,
				files: files?.length ? [...files] : undefined,
				auth: false
			});
		} finally {
			this.#close();
		}
	}

	/**
	 * Ends the response like {@linkcode ServerResponse.end}: with status 200 and a JSON body, the body is sent as the
	 * first response, and a failure is emitted as `error` on the client; otherwise nothing is sent.
	 *
	 * @param body The JSON-encoded interaction response.
	 */
	public end(body?: string | Buffer): this {
		if (this.writableEnded) return this;

		if (this.statusCode !== HttpCodes.OK || !body) {
			this.writableEnded = true;
			this.#close();
			return this;
		}

		this.send(JSON.parse(body.toString())).catch((error: unknown) => container.client.emit('error', error));
		return this;
	}

	#close() {
		this.closed = true;
		this.emit('close');
	}
}

/**
 * The response an interaction is answered through: the HTTP response, or {@linkcode GatewayResponse} for interactions
 * received from the gateway.
 *
 * @since 3.0.0
 */
export type InteractionResponse = ServerResponse | GatewayResponse;
