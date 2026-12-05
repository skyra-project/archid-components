import type { RawFile } from '@discordjs/rest';
import type { NonNullObject } from '@sapphire/utilities';
import type { ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { finished, pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { HttpCodes } from '../../../api/HttpCodes.js';
import { InteractionResponder } from './InteractionResponder.js';

/**
 * Sends the initial response as the body of Discord's HTTP request, for `replyMode: 'http'`.
 *
 * @since 3.0.0
 */
export class HttpInteractionResponder extends InteractionResponder {
	public readonly response: ServerResponse;
	// A reply with files ends the response only once its body is streamed, so `writableEnded` alone is late:
	#sending = false;

	public constructor(response: ServerResponse) {
		super();
		this.response = response;
	}

	public get replied() {
		return this.#sending || this.response.writableEnded;
	}

	public send(_interaction: InteractionResponder.Target, data: NonNullObject, files?: RawFile[]): Promise<void> {
		const { response } = this;
		if (this.replied) throw new Error('Cannot send response, the request has already been replied.');
		// A closed connection never emits `close` again, so waiting for it would never settle:
		if (response.destroyed) throw new Error('Cannot send response, the connection was closed before the reply.');

		this.#sending = true;
		response.statusCode = HttpCodes.OK;

		if (files?.length) {
			const form = new FormData();

			for (const [index, file] of files.entries()) {
				// `new Uint8Array` also takes an `ArrayBuffer`, which `Uint8Array.from` reads as empty:
				const part = typeof file.data === 'object' ? new Uint8Array(file.data) : String(file.data);
				form.append(file.key ?? `files[${index}]`, new Blob([part], { type: file.contentType }), file.name);
			}

			form.append('payload_json', new Blob([JSON.stringify(data)], { type: 'application/json' }));

			// `Response` encodes the multipart body and its boundary, no dependency needed:
			const encoded = new globalThis.Response(form);
			response.setHeader('Content-Type', encoded.headers.get('Content-Type')!);

			return pipeline(Readable.fromWeb(encoded.body! as WebReadableStream), response);
		}

		// Rejects with `ERR_STREAM_PREMATURE_CLOSE` if the connection closes before the body is sent:
		response.end(JSON.stringify(data));
		return finished(response);
	}
}
