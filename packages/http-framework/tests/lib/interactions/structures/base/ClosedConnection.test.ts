import { createServer, request, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ChatInputCommandInteraction, HttpInteractionResponder } from '../../../../../src/index.js';
import { ChatInputApplicationCommandInteractionData } from '../../../../shared.js';

/**
 * Sends a request to a real server and hands the server's response to `onResponse`, after the client either destroys
 * its socket or keeps it open.
 */
function withServerResponse<T>(destroyFirst: boolean, onResponse: (response: ServerResponse) => PromiseLike<T>) {
	return new Promise<{ result: PromiseSettledResult<T>; body: string }>((resolve) => {
		let body = '';
		let result: PromiseSettledResult<T>;
		const finish = () => {
			server.close();
			resolve({ result, body });
		};

		const server = createServer((req, res) => {
			req.resume();
			const run = () =>
				Promise.resolve(onResponse(res)).then(
					(value) => ({ status: 'fulfilled', value }) as const,
					(reason: unknown) => ({ status: 'rejected', reason }) as const
				);

			if (destroyFirst) {
				res.once('close', () => void run().then((settled) => ((result = settled), finish())));
				client.destroy();
			} else {
				void run().then((settled) => (result = settled));
			}
		});

		let client: ReturnType<typeof request>;
		server.listen(0, () => {
			client = request({ port: (server.address() as AddressInfo).port, method: 'POST' }, (res) => {
				res.setEncoding('utf8');
				res.on('data', (chunk: string) => (body += chunk)).on('end', finish);
			});
			client.on('error', () => {});
			client.end('{}');
		});
	});
}

describe('replying over a real connection', () => {
	test('GIVEN the client closed the connection THEN reply resolves to Err instead of hanging', async () => {
		const { result } = await withServerResponse(true, (response) =>
			new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData).reply({
				content: 'Hello'
			})
		);

		expect(result.status).toBe('fulfilled');
		const reply = (result as PromiseFulfilledResult<Awaited<ReturnType<ChatInputCommandInteraction['reply']>>>).value;
		expect(reply.unwrapErr()).toEqual(new Error('Cannot send response, the connection was closed before the reply.'));
	});

	test('GIVEN an open connection THEN reply resolves to Ok and the client receives the body', async () => {
		const { result, body } = await withServerResponse(false, (response) =>
			new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData).reply({
				content: 'Hello'
			})
		);

		expect(result.status).toBe('fulfilled');
		expect((result as PromiseFulfilledResult<Awaited<ReturnType<ChatInputCommandInteraction['reply']>>>).value.isOk()).toBe(true);
		expect(JSON.parse(body)).toEqual({ type: 4, data: { content: 'Hello' } });
	});
});
