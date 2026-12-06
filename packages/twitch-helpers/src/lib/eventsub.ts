import { createHmac } from 'node:crypto';
import { err, ok, type Result } from '@sapphire/result';
import { TwitchEventSubMessageType, TwitchEventSubVerificationErrorReason } from './enums.js';
import { isSignatureEqual } from './signature.js';
import type { TwitchEventSubHeaders, TwitchEventSubMessage, TwitchEventSubResult } from './types.js';
import { getRequiredEventSubSecret } from './variables.js';

/**
 * How old, in milliseconds, a message's timestamp may be before {@link verifyEventSubMessage} rejects it.
 */
export const TwitchEventSubMaximumMessageAge = 10 * 60 * 1000;

const MessageTypes: ReadonlySet<string> = new Set(Object.values(TwitchEventSubMessageType));

/**
 * The error {@link verifyEventSubMessage} returns.
 */
export class TwitchEventSubVerificationError extends Error {
	public readonly reason: TwitchEventSubVerificationErrorReason;

	public constructor(reason: TwitchEventSubVerificationErrorReason, message: string) {
		super(message);
		this.name = 'TwitchEventSubVerificationError';
		this.reason = reason;
	}
}

/**
 * Verifies an EventSub webhook request as Twitch requires, then parses its body:
 *
 * 1. the `Twitch-Eventsub-Message-Id`, `-Timestamp`, `-Signature` and `-Type` headers are present;
 * 2. the timestamp is no older than 10 minutes ({@link TwitchEventSubMaximumMessageAge});
 * 3. the `sha256=` signature matches the HMAC of the id, the timestamp and the raw body, compared in constant time;
 * 4. the body is JSON with the fields of its message type.
 *
 * Discarding messages whose `id` was already handled is left to the caller.
 *
 * @remarks This requires `process.env.TWITCH_EVENT_SUB_SECRET` or `setVariables({ eventSubSecret })`, and throws
 * without either.
 * @param headers The request headers.
 * @param rawBody The request body exactly as received. Re-serialized JSON may not match the signature.
 * @param now The current time in milliseconds, for tests.
 * @returns The message, or the reason it was rejected.
 *
 * @example
 * ```typescript
 * const result = verifyEventSubMessage(request.headers, await request.readBodyText());
 * if (result.isErr()) {
 * 	const error = result.unwrapErr();
 * 	return error.reason === TwitchEventSubVerificationErrorReason.InvalidSignature ||
 * 		error.reason === TwitchEventSubVerificationErrorReason.ExpiredTimestamp
 * 		? response.forbidden(error.message)
 * 		: response.badRequest(error.message);
 * }
 *
 * const message = result.unwrap();
 * switch (message.type) {
 * 	case TwitchEventSubMessageType.WebhookCallbackVerification:
 * 		return response.text(message.challenge);
 * 	case TwitchEventSubMessageType.Revocation:
 * 		await removeSubscription(message.subscription.id, message.subscription.status);
 * 		return response.noContent();
 * 	case TwitchEventSubMessageType.Notification:
 * 		response.noContent();
 * 		return handleEvent(message.subscription.type, message.event);
 * }
 * ```
 */
export function verifyEventSubMessage<T = object>(
	headers: TwitchEventSubHeaders,
	rawBody: string | Uint8Array,
	now = Date.now()
): Result<TwitchEventSubMessage<T>, TwitchEventSubVerificationError> {
	const secret = getRequiredEventSubSecret();

	const id = getHeader(headers, 'twitch-eventsub-message-id');
	const timestamp = getHeader(headers, 'twitch-eventsub-message-timestamp');
	const signature = getHeader(headers, 'twitch-eventsub-message-signature');
	const type = getHeader(headers, 'twitch-eventsub-message-type');
	if (id === null || timestamp === null || signature === null || type === null) {
		return fail(TwitchEventSubVerificationErrorReason.InvalidHeaders, 'Missing or repeated Twitch EventSub headers');
	}

	if (!MessageTypes.has(type)) {
		return fail(TwitchEventSubVerificationErrorReason.InvalidHeaders, `Unknown Twitch EventSub message type "${type}"`);
	}

	const time = Date.parse(timestamp);
	if (Number.isNaN(time)) {
		return fail(TwitchEventSubVerificationErrorReason.InvalidTimestamp, 'Invalid Twitch EventSub message timestamp');
	}

	if (now - time > TwitchEventSubMaximumMessageAge) {
		return fail(TwitchEventSubVerificationErrorReason.ExpiredTimestamp, 'The Twitch EventSub message is older than 10 minutes');
	}

	const [algorithm, hex] = splitSignature(signature);
	const digest = algorithm === 'sha256' ? createHmac('sha256', secret).update(id).update(timestamp).update(rawBody).digest() : null;
	if (digest === null || !isSignatureEqual(digest, hex)) {
		return fail(TwitchEventSubVerificationErrorReason.InvalidSignature, 'Invalid Twitch EventSub message signature');
	}

	const body = parseBody(rawBody);
	if (body === null || !isObject(body.subscription)) return malformed();

	const base = { id, timestamp: new Date(time), subscription: body.subscription as unknown as TwitchEventSubResult };
	switch (type as TwitchEventSubMessageType) {
		case TwitchEventSubMessageType.Notification:
			if (!isObject(body.event)) return malformed();
			return ok({ type: TwitchEventSubMessageType.Notification, ...base, event: body.event } as TwitchEventSubMessage<T>);
		case TwitchEventSubMessageType.WebhookCallbackVerification:
			if (typeof body.challenge !== 'string') return malformed();
			return ok({
				type: TwitchEventSubMessageType.WebhookCallbackVerification,
				...base,
				challenge: body.challenge
			} as TwitchEventSubMessage<T>);
		case TwitchEventSubMessageType.Revocation:
			return ok({ type: TwitchEventSubMessageType.Revocation, ...base } as TwitchEventSubMessage<T>);
	}
}

function getHeader(headers: TwitchEventSubHeaders, name: string): string | null {
	const value = typeof headers.get === 'function' ? (headers as globalThis.Headers).get(name) : (headers as Record<string, unknown>)[name];
	return typeof value === 'string' && value.length > 0 ? value : null;
}

function splitSignature(signature: string): [algorithm: string, hex: string] {
	const index = signature.indexOf('=');
	return index === -1 ? ['', ''] : [signature.slice(0, index), signature.slice(index + 1)];
}

function parseBody(rawBody: string | Uint8Array): Record<string, unknown> | null {
	try {
		const body: unknown = JSON.parse(typeof rawBody === 'string' ? rawBody : Buffer.from(rawBody).toString('utf8'));
		return isObject(body) ? body : null;
	} catch {
		return null;
	}
}

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function malformed() {
	return fail(TwitchEventSubVerificationErrorReason.MalformedBody, 'Malformed Twitch EventSub message body');
}

function fail(reason: TwitchEventSubVerificationErrorReason, message: string) {
	return err(new TwitchEventSubVerificationError(reason, message));
}
