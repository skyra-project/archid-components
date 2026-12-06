import { InteractionResponseType, MessageFlags } from 'discord-api-types/v10';
import {
	ChatInputCommandInteraction,
	type DeferResponseOptions,
	HttpInteractionResponder,
	type MessageResponseOptions,
	type ModalResponseOptions,
	PartialMessage
} from '../../../../../src/index.js';
import { ChatInputApplicationCommandInteractionData, makeResponse, MultipleFilesData } from '../../../../shared.js';

// NOTE: The reason why we use `spy.mock.calls[0][0]` is because `toHaveBeenCalledWith` would need to match
// a function, which is impossible to do in tests, so we hack into the mock's calls and match the first
// parameter.

describe('CommandInteraction', () => {
	const AlreadyRepliedMessage = 'Cannot send response, the request has already been replied.';

	describe('reply', () => {
		const data: MessageResponseOptions = { content: 'Hello There' };

		test('GIVEN one call THEN sends data correctly', async () => {
			const response = makeResponse();
			const instance = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			const spy = vi.spyOn(response, 'end');
			const message = (await instance.reply(data)).unwrap();

			expect(spy).toHaveBeenCalledOnce();
			expect(spy.mock.calls[0][0]).toBe(JSON.stringify({ type: InteractionResponseType.ChannelMessageWithSource, data }));
			expect<PartialMessage<ChatInputCommandInteraction>>(message).toBeInstanceOf(PartialMessage);
		});

		test('GIVEN two calls THEN the second resolves to Err', async () => {
			const instance = new ChatInputCommandInteraction(
				new HttpInteractionResponder(makeResponse()),
				ChatInputApplicationCommandInteractionData
			);

			await instance.reply(data);
			expect((await instance.reply(data)).unwrapErr()).toEqual(new Error(AlreadyRepliedMessage));
		});

		test('GIVEN a reply that is not awaited THEN it is sent and replied is true at once', () => {
			const response = makeResponse();
			const instance = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			const spy = vi.spyOn(response, 'end');
			void instance.reply(data);

			expect(spy).toHaveBeenCalledOnce();
			expect(instance.replied).toBe(true);
		});

		test('GIVEN reply with files THEN sends multipart/form-data', async () => {
			const response = makeResponse();
			const interaction = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			const spy = vi.spyOn(response, 'write');

			await interaction.reply({
				content: 'Hello with multiple files',
				files: MultipleFilesData
			});

			const calls = spy.mock.calls.flatMap((calls) => calls[0]);
			const buffers = calls.map((u: Uint8Array) => Buffer.from(u));
			const joined = Buffer.concat(buffers);

			expect(joined.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBeGreaterThan(0);
			expect(joined.includes(Buffer.from('file1.png'))).toBe(true);
			expect(joined.includes(Buffer.from('image/png'))).toBe(true);
			expect(joined.includes(Buffer.from('file content'))).toBe(true);

			expect(response.getHeader('Content-Type')).toContain('multipart/form-data');
			expect(response.writableEnded).toBe(true);
		});

		test('GIVEN reply with files that is not awaited THEN replied is true at once and a second reply resolves to Err', async () => {
			const response = makeResponse();
			const interaction = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			const first = interaction.reply({ content: 'Hello with files', files: MultipleFilesData });
			expect(interaction.replied).toBe(true);
			expect(response.writableEnded).toBe(false);

			expect((await interaction.reply(data)).unwrapErr()).toEqual(new Error(AlreadyRepliedMessage));
			expect((await first).isOk()).toBe(true);
			expect(response.writableEnded).toBe(true);
		});

		test('GIVEN reply with an ArrayBuffer file THEN sends its bytes', async () => {
			const response = makeResponse();
			const interaction = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);
			const spy = vi.spyOn(response, 'write');

			const bytes = Uint8Array.from([0xde, 0xad, 0xbe, 0xef]);
			// Not in RawFile's type, but JavaScript callers pass it:
			const file = { name: 'raw.bin', data: bytes.buffer as unknown as Uint8Array };
			await interaction.reply({ content: 'Hello with an ArrayBuffer', files: [file] });

			const joined = Buffer.concat(spy.mock.calls.map((calls) => Buffer.from(calls[0] as Uint8Array)));
			expect(joined.includes(Buffer.from(bytes))).toBe(true);
		});

		test('GIVEN reply with empty files array THEN sends JSON', async () => {
			const response = makeResponse();
			const interaction = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			await interaction.reply({
				content: 'Hello with empty files',
				files: []
			});

			// Content-Type application/json is not mocked as it is set early in the response lifecycle
			expect(response.getHeader('Content-Type')).toBeUndefined();
			expect(response.writableEnded).toBe(true);
		});
	});

	describe('defer', () => {
		const data: DeferResponseOptions = { flags: MessageFlags.Ephemeral };
		test('GIVEN one call THEN sends data correctly', async () => {
			const response = makeResponse();
			const instance = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			const spy = vi.spyOn(response, 'end');
			const message = (await instance.defer(data)).unwrap();

			expect(spy).toHaveBeenCalledOnce();
			expect(spy.mock.calls[0][0]).toBe(JSON.stringify({ type: InteractionResponseType.DeferredChannelMessageWithSource, data }));
			expect<PartialMessage<ChatInputCommandInteraction>>(message).toBeInstanceOf(PartialMessage);
		});

		test('GIVEN two calls THEN the second resolves to Err', async () => {
			const instance = new ChatInputCommandInteraction(
				new HttpInteractionResponder(makeResponse()),
				ChatInputApplicationCommandInteractionData
			);

			await instance.defer(data);
			expect((await instance.defer(data)).unwrapErr()).toEqual(new Error(AlreadyRepliedMessage));
		});
	});

	describe('showModal', () => {
		const data: ModalResponseOptions = { title: 'Foo', custom_id: 'modal:test', components: [] };
		test('GIVEN one call THEN sends data correctly', async () => {
			const response = makeResponse();
			const instance = new ChatInputCommandInteraction(new HttpInteractionResponder(response), ChatInputApplicationCommandInteractionData);

			const spy = vi.spyOn(response, 'end');
			await instance.showModal(data);

			expect(spy).toHaveBeenCalledOnce();
			expect(spy.mock.calls[0][0]).toBe(JSON.stringify({ type: InteractionResponseType.Modal, data }));
		});

		test('GIVEN two calls THEN the second resolves to Err', async () => {
			const instance = new ChatInputCommandInteraction(
				new HttpInteractionResponder(makeResponse()),
				ChatInputApplicationCommandInteractionData
			);

			await instance.showModal(data);
			expect((await instance.showModal(data)).unwrapErr()).toEqual(new Error(AlreadyRepliedMessage));
		});
	});

	describe.todo('followup');
});
