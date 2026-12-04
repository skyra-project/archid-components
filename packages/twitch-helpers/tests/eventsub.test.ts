import { createHmac } from 'node:crypto';
import {
	checkSignature,
	setVariables,
	TwitchEventSubMessageType,
	TwitchEventSubRevocationStatus,
	TwitchEventSubVerificationError,
	TwitchEventSubVerificationErrorReason,
	verifyEventSubMessage
} from '../src/index.js';

const Secret = 'a-secret-of-at-least-ten-characters';
const Now = Date.parse('2026-12-04T12:00:00.000Z');
const Timestamp = '2026-12-04T11:55:00.123456789Z';

const subscription = {
	id: 'f1c2a387-161a-49f9-a165-0f21d7a4e1c4',
	status: 'enabled',
	type: 'stream.online',
	version: '1',
	cost: 0,
	condition: { broadcaster_user_id: '12826' },
	transport: { method: 'webhook', callback: 'https://example.com/webhooks/callback' },
	created_at: '2026-12-04T11:50:00.000000000Z'
};

function sign(id: string, timestamp: string, body: string, secret = Secret) {
	return `sha256=${createHmac('sha256', secret)
		.update(id + timestamp + body)
		.digest('hex')}`;
}

function request(type: string, body: object, overrides: Record<string, string | string[] | undefined> = {}) {
	const raw = JSON.stringify(body);
	const headers = {
		'twitch-eventsub-message-id': 'message-1',
		'twitch-eventsub-message-timestamp': Timestamp,
		'twitch-eventsub-message-type': type,
		'twitch-eventsub-message-signature': sign('message-1', overrides['twitch-eventsub-message-timestamp']?.toString() ?? Timestamp, raw),
		...overrides
	};
	return { headers, raw };
}

function reasonOf(result: ReturnType<typeof verifyEventSubMessage>) {
	const error = result.unwrapErr();
	expect(error).toBeInstanceOf(TwitchEventSubVerificationError);
	return error.reason;
}

beforeAll(() => setVariables({ eventSubSecret: Secret }));

describe('checkSignature', () => {
	const data = 'message-1' + Timestamp + '{}';
	const hex = createHmac('sha256', Secret).update(data).digest('hex');

	test('GIVEN the right signature THEN returns true', () => {
		expect(checkSignature('sha256', hex, data)).toBe(true);
		expect(checkSignature('sha256', hex.toUpperCase(), data)).toBe(true);
	});

	test('GIVEN a different signature of the same length THEN returns false', () => {
		expect(checkSignature('sha256', createHmac('sha256', 'other').update(data).digest('hex'), data)).toBe(false);
	});

	test.each([
		['shorter', hex.slice(0, -2)],
		['longer', `${hex}00`],
		['trailing non-hex', `${hex.slice(0, -1)}z`],
		['empty', ''],
		['missing', undefined as unknown as string]
	])('GIVEN a %s signature THEN returns false without throwing', (_, signature) => {
		expect(checkSignature('sha256', signature, data)).toBe(false);
	});

	test('GIVEN an unknown algorithm THEN returns false without throwing', () => {
		expect(checkSignature('not-an-algorithm', hex, data)).toBe(false);
	});
});

describe('verifyEventSubMessage', () => {
	test('GIVEN a notification THEN returns it with the event', () => {
		const event = { broadcaster_user_id: '12826', broadcaster_user_login: 'twitch', broadcaster_user_name: 'Twitch', type: 'live' };
		const { headers, raw } = request(TwitchEventSubMessageType.Notification, { subscription, event });

		expect(verifyEventSubMessage(headers, raw, Now).unwrap()).toEqual({
			type: TwitchEventSubMessageType.Notification,
			id: 'message-1',
			timestamp: new Date('2026-12-04T11:55:00.123Z'),
			subscription,
			event
		});
	});

	test('GIVEN a webhook callback verification THEN returns the challenge', () => {
		const { headers, raw } = request(TwitchEventSubMessageType.WebhookCallbackVerification, {
			subscription,
			challenge: 'pogchamp-kappa-360noscope'
		});
		expect(verifyEventSubMessage(headers, raw, Now).unwrap()).toMatchObject({
			type: TwitchEventSubMessageType.WebhookCallbackVerification,
			challenge: 'pogchamp-kappa-360noscope'
		});
	});

	test('GIVEN a revocation THEN returns the subscription and its status', () => {
		const revoked = { ...subscription, status: TwitchEventSubRevocationStatus.AuthorizationRevoked };
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription: revoked });

		const message = verifyEventSubMessage(headers, raw, Now).unwrap();
		expect(message.type).toBe(TwitchEventSubMessageType.Revocation);
		expect(message.subscription.status).toBe(TwitchEventSubRevocationStatus.AuthorizationRevoked);
	});

	test('GIVEN the body as a Buffer and Fetch API headers THEN verifies it', () => {
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription });
		expect(verifyEventSubMessage(new Headers(headers), Buffer.from(raw), Now).isOk()).toBe(true);
	});

	test('GIVEN a timestamp exactly 10 minutes old THEN accepts it', () => {
		const timestamp = '2026-12-04T11:50:00Z';
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription }, { 'twitch-eventsub-message-timestamp': timestamp });
		expect(verifyEventSubMessage(headers, raw, Now).isOk()).toBe(true);
	});

	test('GIVEN a timestamp older than 10 minutes THEN rejects it as expired', () => {
		const timestamp = '2026-12-04T11:49:59.999Z';
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription }, { 'twitch-eventsub-message-timestamp': timestamp });
		expect(reasonOf(verifyEventSubMessage(headers, raw, Now))).toBe(TwitchEventSubVerificationErrorReason.ExpiredTimestamp);
	});

	test('GIVEN an unparseable timestamp THEN rejects it', () => {
		const { headers, raw } = request(
			TwitchEventSubMessageType.Revocation,
			{ subscription },
			{ 'twitch-eventsub-message-timestamp': 'yesterday' }
		);
		expect(reasonOf(verifyEventSubMessage(headers, raw, Now))).toBe(TwitchEventSubVerificationErrorReason.InvalidTimestamp);
	});

	test.each([
		['a missing id', { 'twitch-eventsub-message-id': undefined }],
		['a missing signature', { 'twitch-eventsub-message-signature': undefined }],
		['a repeated header', { 'twitch-eventsub-message-id': ['message-1', 'message-2'] }],
		['an unknown message type', { 'twitch-eventsub-message-type': 'subscription' }]
	])('GIVEN %s THEN rejects the headers', (_, overrides) => {
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription }, overrides);
		expect(reasonOf(verifyEventSubMessage(headers, raw, Now))).toBe(TwitchEventSubVerificationErrorReason.InvalidHeaders);
	});

	test.each([
		['another secret', (raw: string) => sign('message-1', Timestamp, raw, 'another-secret')],
		['another algorithm', (raw: string) => `sha1=${createHmac('sha1', Secret).update(`message-1${Timestamp}${raw}`).digest('hex')}`],
		['no algorithm', (raw: string) => sign('message-1', Timestamp, raw).slice('sha256='.length)]
	])('GIVEN a signature with %s THEN rejects it', (_, signature) => {
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription });
		const result = verifyEventSubMessage({ ...headers, 'twitch-eventsub-message-signature': signature(raw) }, raw, Now);
		expect(reasonOf(result)).toBe(TwitchEventSubVerificationErrorReason.InvalidSignature);
	});

	test('GIVEN a body changed after signing THEN rejects the signature', () => {
		const { headers, raw } = request(TwitchEventSubMessageType.Revocation, { subscription });
		expect(reasonOf(verifyEventSubMessage(headers, raw.replace('12826', '12827'), Now))).toBe(
			TwitchEventSubVerificationErrorReason.InvalidSignature
		);
	});

	test('GIVEN a type header that does not match the signed body THEN rejects the body', () => {
		// The type header is not signed, so a verification body sent as a notification has no event:
		const { headers, raw } = request(TwitchEventSubMessageType.Notification, { subscription, challenge: 'challenge' });
		expect(reasonOf(verifyEventSubMessage(headers, raw, Now))).toBe(TwitchEventSubVerificationErrorReason.MalformedBody);
	});

	test('GIVEN a signed body that is not JSON THEN rejects the body', () => {
		const headers = {
			'twitch-eventsub-message-id': 'message-1',
			'twitch-eventsub-message-timestamp': Timestamp,
			'twitch-eventsub-message-type': TwitchEventSubMessageType.Revocation,
			'twitch-eventsub-message-signature': sign('message-1', Timestamp, 'not json')
		};
		expect(reasonOf(verifyEventSubMessage(headers, 'not json', Now))).toBe(TwitchEventSubVerificationErrorReason.MalformedBody);
	});
});
