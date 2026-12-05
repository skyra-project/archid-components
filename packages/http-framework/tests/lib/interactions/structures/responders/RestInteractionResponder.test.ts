import type { REST } from '@discordjs/rest';
import { container } from '@sapphire/pieces';
import { RestInteractionResponder } from '../../../../../src/index.js';

describe('RestInteractionResponder', () => {
	const target = { id: '1', token: 'token' };
	const data = { type: 4, data: { content: 'Hello' } };
	const post = vi.fn<(...args: unknown[]) => Promise<unknown>>();

	beforeEach(() => {
		post.mockReset();
		container.rest = { post } as unknown as REST;
	});

	test('GIVEN a send THEN replied is true at once and the second send rejects', async () => {
		post.mockResolvedValue(undefined);
		const responder = new RestInteractionResponder();

		const sending = responder.send(target, data);
		expect(responder.replied).toBe(true);
		await sending;

		await expect(responder.send(target, data)).rejects.toThrowError('Cannot send response, the request has already been replied.');
		expect(post).toHaveBeenCalledOnce();
	});

	test('GIVEN the callback fails THEN rejects and replied goes back to false', async () => {
		post.mockRejectedValueOnce(new Error('Unknown interaction')).mockResolvedValueOnce(undefined);
		const responder = new RestInteractionResponder();

		await expect(responder.send(target, data)).rejects.toThrowError('Unknown interaction');
		expect(responder.replied).toBe(false);

		await responder.send(target, data);
		expect(post).toHaveBeenCalledTimes(2);
	});
});
