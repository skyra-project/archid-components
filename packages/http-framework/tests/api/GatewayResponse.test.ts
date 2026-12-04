import type { REST } from '@discordjs/rest';
import { InteractionResponseType, Routes } from 'discord-api-types/v10';
import { ChatInputCommandInteraction, GatewayResponse, ModalSubmitInteraction } from '../../src/index.js';
import { ChatInputApplicationCommandInteractionData, ModalSubmitInteractionData, MultipleFilesData } from '../shared.js';

function makeRest(post: (...args: unknown[]) => Promise<unknown> = async () => undefined) {
	const rest = { post: vi.fn(post) };
	return { rest, typed: rest as unknown as REST };
}

const { id, token } = ChatInputApplicationCommandInteractionData;
const callback = Routes.interactionCallback(id, token);

describe('GatewayResponse', () => {
	test('GIVEN send THEN posts the callback without auth and closes', async () => {
		const { rest, typed } = makeRest();
		const response = new GatewayResponse(typed, { id, token });
		const close = vi.fn();
		response.on('close', close);

		const body = { type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'Pong!' } };
		await response.send(body);

		expect(rest.post).toHaveBeenCalledExactlyOnceWith(callback, { body, files: undefined, auth: false });
		expect(response.writableEnded).toBe(true);
		expect(response.closed).toBe(true);
		expect(close).toHaveBeenCalledOnce();
	});

	test('GIVEN send with files THEN passes them to REST', async () => {
		const { rest, typed } = makeRest();
		await new GatewayResponse(typed, { id, token }).send({ type: InteractionResponseType.ChannelMessageWithSource }, MultipleFilesData);

		expect(rest.post.mock.calls[0][1]).toEqual({
			body: { type: InteractionResponseType.ChannelMessageWithSource },
			files: MultipleFilesData,
			auth: false
		});
	});

	test('GIVEN Discord refuses the callback THEN send rejects and the response closes', async () => {
		const error = new Error('Interaction has already been acknowledged.');
		const { typed } = makeRest(async () => {
			throw error;
		});
		const response = new GatewayResponse(typed, { id, token });

		await expect(response.send({ type: InteractionResponseType.ChannelMessageWithSource })).rejects.toBe(error);
		expect(response.closed).toBe(true);
	});

	test('GIVEN a second send THEN throws', async () => {
		const { typed } = makeRest();
		const response = new GatewayResponse(typed, { id, token });
		await response.send({ type: InteractionResponseType.ChannelMessageWithSource });

		await expect(response.send({ type: InteractionResponseType.ChannelMessageWithSource })).rejects.toThrowError(
			'Cannot send response, the request has already been replied.'
		);
	});

	test('GIVEN end with a non-200 status THEN sends nothing and closes', () => {
		const { rest, typed } = makeRest();
		const response = new GatewayResponse(typed, { id, token });
		response.statusCode = 501;
		response.end('{"message":"Unknown command name"}');

		expect(rest.post).not.toHaveBeenCalled();
		expect(response.writableEnded).toBe(true);
		expect(response.closed).toBe(true);
	});

	test('GIVEN end with a JSON body THEN posts it', () => {
		const { rest, typed } = makeRest();
		const body = { type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'Error' } };
		new GatewayResponse(typed, { id, token }).end(JSON.stringify(body));

		expect(rest.post).toHaveBeenCalledExactlyOnceWith(callback, { body, files: undefined, auth: false });
	});

	test('GIVEN an interaction reply with files THEN the callback carries them', async () => {
		const { rest, typed } = makeRest();
		const interaction = new ChatInputCommandInteraction(new GatewayResponse(typed, { id, token }), ChatInputApplicationCommandInteractionData);

		await interaction.reply({ content: 'List', files: MultipleFilesData });

		expect(rest.post).toHaveBeenCalledExactlyOnceWith(callback, {
			body: { type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'List' } },
			files: MultipleFilesData,
			auth: false
		});
		expect(interaction.replied).toBe(true);
	});

	test('GIVEN a modal submit reply with files THEN the files stay out of the JSON', async () => {
		const { rest, typed } = makeRest();
		const { id: modalId, token: modalToken } = ModalSubmitInteractionData;
		const interaction = new ModalSubmitInteraction(new GatewayResponse(typed, { id: modalId, token: modalToken }), ModalSubmitInteractionData);

		await interaction.reply({ content: 'Saved', files: MultipleFilesData });

		expect(rest.post.mock.calls[0][1]).toEqual({
			body: { type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'Saved' } },
			files: MultipleFilesData,
			auth: false
		});
	});
});
