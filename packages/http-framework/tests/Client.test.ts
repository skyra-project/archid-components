import type { ServerResponse } from 'node:http';
import { Writable } from 'node:stream';
import type { REST } from '@discordjs/rest';
import { InteractionResponseType, MessageFlags, type APIInteraction } from 'discord-api-types/v10';
import { ChatInputCommandInteraction, Client, Command, InteractionHandler, RegisterCommand, container } from '../src/index.js';
import { ChatInputApplicationCommandInteractionData, MessageComponentButtonInteractionData } from './shared.js';

function makeRest() {
	const rest = { setToken: vi.fn() };
	return { rest, typed: rest as unknown as REST };
}

// The part of `ServerResponse` the framework touches, recording the body it ends with.
class FakeResponse extends Writable {
	public statusCode = 200;
	public body: string | undefined;

	public setHeader() {
		return this;
	}

	public removeHeader() {}

	public override _write(chunk: Buffer, _encoding: BufferEncoding, callback: () => void) {
		this.body = (this.body ?? '') + chunk.toString();
		callback();
	}
}

class TestClient extends Client {
	public handle(interaction: APIInteraction, response: FakeResponse) {
		return this.handleHttpMessage(interaction as never, response as unknown as ServerResponse);
	}
}

describe('Client', () => {
	beforeEach(() => {
		vi.stubEnv('DISCORD_TOKEN', '');
		vi.stubEnv('DISCORD_CLIENT_ID', '');
		vi.stubEnv('DISCORD_PUBLIC_KEY', '');
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	describe('options', () => {
		test('GIVEN no token and a client id THEN constructs', () => {
			const client = new Client({ clientId: '737141877803057244' });
			expect(client.id).toBe('737141877803057244');
			expect(container.rest).toBeDefined();
		});

		test('GIVEN no token and no client id THEN throws', () => {
			expect(() => new Client()).toThrowError('The clientId cannot be empty when there is no discordToken to read it from');
		});

		test('GIVEN no public key THEN listen rejects', async () => {
			await expect(new Client({ clientId: '1' }).listen({ port: 0 })).rejects.toThrowError('The discordPublicKey cannot be empty');
		});

		test('GIVEN a REST THEN reuses it and keeps its token', () => {
			vi.stubEnv('DISCORD_CLIENT_ID', undefined);
			vi.stubEnv('DISCORD_TOKEN', 'MQ.env.token');
			const { rest, typed } = makeRest();
			new Client({ rest: typed });

			expect(container.rest).toBe(typed);
			expect(container.applicationCommandRegistry['clientId' as never]).toBe('1');
			expect(rest.setToken).not.toHaveBeenCalled();
		});

		test('GIVEN a REST and an explicit token THEN sets the token on it', () => {
			const { rest, typed } = makeRest();
			new Client({ clientId: '1', rest: typed, discordToken: 'explicit' });

			expect(rest.setToken).toHaveBeenCalledExactlyOnceWith('explicit');
		});
	});

	// Skyra captures errors in `commandError`/`interactionHandlerError` and replies with the event id; `error` comes
	// after them, and with `httpReplyOnError: false` the framework leaves the response to those listeners.
	describe('error listeners reply before error', () => {
		const reply = { type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'Event abc123', flags: MessageFlags.Ephemeral } };

		@RegisterCommand({ name: 'failing', description: 'Always fails' })
		class FailingCommand extends Command {
			public override chatInputRun(): never {
				throw new Error('Command failed');
			}
		}

		class FailingHandler extends InteractionHandler {
			public run(): never {
				throw new Error('Handler failed');
			}
		}

		beforeAll(async () => {
			new Client({ clientId: '1' });
			// Queued until the store loads:
			await container.stores.get('commands').loadPiece({ name: 'failing', piece: FailingCommand });
			await container.stores.get('interaction-handlers').loadPiece({ name: 'failing', piece: FailingHandler });
			await container.stores.get('commands').loadAll();
			await container.stores.get('interaction-handlers').loadAll();
		});

		test.each([
			[
				'commandError',
				{ ...ChatInputApplicationCommandInteractionData, data: { ...ChatInputApplicationCommandInteractionData.data, name: 'failing' } }
			],
			[
				'interactionHandlerError',
				{ ...MessageComponentButtonInteractionData, data: { ...MessageComponentButtonInteractionData.data, custom_id: 'failing.x' } }
			]
		] as const)('GIVEN %s with an async listener THEN its reply is sent and error follows', async (event, interaction) => {
			const client = new TestClient({ clientId: '1', httpReplyOnError: false });

			const order: string[] = [];
			client.on(event as 'commandError', async (_error, context) => {
				order.push(event);
				await Promise.resolve(); // e.g. captureException
				await context.structure.reply(reply.data);
			});
			client.on('error', () => order.push('error'));

			const response = new FakeResponse();
			await client.handle(interaction as APIInteraction, response);
			await client.waitForAllListenersToComplete();

			expect(order).toEqual([event, 'error']);
			expect(response.statusCode).toBe(200);
			expect(JSON.parse(response.body!)).toEqual(reply);
		});
	});

	describe('routing', () => {
		const chatInput = (name: string) =>
			({ ...ChatInputApplicationCommandInteractionData, data: { ...ChatInputApplicationCommandInteractionData.data, name } }) as APIInteraction;

		@RegisterCommand({ name: 'twice', description: 'Replies twice, returning the second reply' })
		class ReturnsReplyCommand extends Command {
			public override chatInputRun(interaction: Command.ChatInputInteraction) {
				void interaction.reply({ content: 'first' });
				return interaction.reply({ content: 'second' });
			}
		}

		@RegisterCommand({ name: 'awaits', description: 'Replies twice, awaiting the second reply' })
		class AwaitsReplyCommand extends Command {
			public override async chatInputRun(interaction: Command.ChatInputInteraction) {
				void interaction.reply({ content: 'first' });
				await interaction.reply({ content: 'second' });
			}
		}

		@RegisterCommand({ name: 'ignores', description: 'Replies twice, neither awaiting nor returning the second reply' })
		class IgnoresReplyCommand extends Command {
			public override chatInputRun(interaction: Command.ChatInputInteraction) {
				void interaction.reply({ content: 'first' });
				void interaction.reply({ content: 'second' });
				return 'done';
			}
		}

		beforeAll(async () => {
			new Client({ clientId: '1' });
			await container.stores.get('commands').loadPiece({ name: 'twice', piece: ReturnsReplyCommand });
			await container.stores.get('commands').loadPiece({ name: 'awaits', piece: AwaitsReplyCommand });
			await container.stores.get('commands').loadPiece({ name: 'ignores', piece: IgnoresReplyCommand });
			await container.stores.get('commands').loadAll();
		});

		test('GIVEN an unknown command THEN commandNameUnknown gets the structure and the request gets 501', async () => {
			const client = new TestClient({ clientId: '1' });
			const listener = vi.fn();
			client.on('commandNameUnknown', listener);

			const response = new FakeResponse();
			await client.handle(chatInput('missing'), response);

			expect(listener).toHaveBeenCalledOnce();
			expect(listener.mock.calls[0][0]).toBeInstanceOf(ChatInputCommandInteraction);
			expect(response.statusCode).toBe(501);
			expect(JSON.parse(response.body!)).toEqual({ message: 'Unknown command name' });
		});

		test('GIVEN an unknown command and a listener that replies THEN its reply is kept', async () => {
			const client = new TestClient({ clientId: '1' });
			client.on('commandNameUnknown', (structure) => void structure.reply({ content: 'No such command' }));

			const response = new FakeResponse();
			await client.handle(chatInput('missing'), response);

			expect(response.statusCode).toBe(200);
			expect(JSON.parse(response.body!)).toEqual({
				type: InteractionResponseType.ChannelMessageWithSource,
				data: { content: 'No such command' }
			});
		});

		test('GIVEN an unknown command type THEN emits error and answers 501', async () => {
			const client = new TestClient({ clientId: '1' });
			const errors: unknown[] = [];
			client.on('error', (error) => errors.push(error));

			const interaction = {
				...ChatInputApplicationCommandInteractionData,
				data: { ...ChatInputApplicationCommandInteractionData.data, type: 99 }
			};
			const response = new FakeResponse();
			await client.handle(interaction as unknown as APIInteraction, response);

			expect(errors).toEqual([new Error('Unknown application command type')]);
			expect(response.statusCode).toBe(501);
			expect(JSON.parse(response.body!)).toEqual({ message: 'Received unknown interaction type' });
		});

		// Replies resolve to a Result, and a failed one reaches commandError once, whether the command returns it, only
		// awaits it, or ignores it.
		test.each([
			['returned', 'twice', ['commandError']],
			['awaited', 'awaits', ['commandError']],
			['ignored', 'ignores', ['commandError']]
		])('GIVEN a failed reply that is %s THEN emits %s', async (_, name, expected) => {
			const client = new TestClient({ clientId: '1', httpReplyOnError: false });
			const events: string[] = [];
			client.on('commandSuccess', () => events.push('commandSuccess'));
			client.on('commandError', () => events.push('commandError'));
			client.on('error', () => {});

			await client.handle(chatInput(name), new FakeResponse());

			expect(events).toEqual(expected);
		});
	});

	describe('replyMode rest', () => {
		const chatInput = (name: string) =>
			({ ...ChatInputApplicationCommandInteractionData, data: { ...ChatInputApplicationCommandInteractionData.data, name } }) as APIInteraction;
		const callback = `/interactions/${ChatInputApplicationCommandInteractionData.id}/${ChatInputApplicationCommandInteractionData.token}/callback`;
		const replies: unknown[] = [];

		@RegisterCommand({ name: 'greet', description: 'Replies through the callback' })
		class GreetCommand extends Command {
			public override async chatInputRun(interaction: Command.ChatInputInteraction) {
				replies.push(await interaction.reply({ content: 'Hello' }));
			}
		}

		function makeRestClient(post: (...args: unknown[]) => Promise<unknown>) {
			const rest = { setToken: vi.fn(), post: vi.fn(post) };
			const client = new TestClient({ clientId: '1', rest: rest as unknown as REST, replyMode: 'rest' });
			return { client, post: rest.post };
		}

		beforeAll(async () => {
			new Client({ clientId: '1' });
			await container.stores.get('commands').loadPiece({ name: 'greet', piece: GreetCommand });
			await container.stores.get('commands').loadAll();
		});

		beforeEach(() => {
			replies.length = 0;
		});

		test('GIVEN a known command THEN answers 202 without a body and replies through the callback', async () => {
			const { client, post } = makeRestClient(() => Promise.resolve(undefined));
			const response = new FakeResponse();
			await client.handle(chatInput('greet'), response);

			expect(response.statusCode).toBe(202);
			expect(response.body).toBeUndefined();
			expect(response.writableEnded).toBe(true);
			expect(post).toHaveBeenCalledExactlyOnceWith(callback, {
				body: { type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'Hello' } },
				files: undefined,
				auth: false
			});
			expect(replies).toHaveLength(1);
			expect((replies[0] as { isOk(): boolean }).isOk()).toBe(true);
		});

		test('GIVEN the callback fails THEN the reply resolves to Err with the error, which reaches commandError', async () => {
			const error = new Error('Unknown interaction');
			const { client } = makeRestClient(() => Promise.reject(error));
			const commandError = vi.fn();
			client.on('commandError', commandError);
			client.on('error', () => {});
			await client.handle(chatInput('greet'), new FakeResponse());

			expect((replies[0] as { unwrapErr(): unknown }).unwrapErr()).toBe(error);
			expect(commandError).toHaveBeenCalledOnce();
			expect(commandError.mock.calls[0][0]).toBe(error);
		});

		test('GIVEN an unknown command THEN answers 501 over HTTP and posts nothing', async () => {
			const { client, post } = makeRestClient(() => Promise.resolve(undefined));
			client.on('commandNameUnknown', () => {});
			const response = new FakeResponse();
			await client.handle(chatInput('missing'), response);

			expect(response.statusCode).toBe(501);
			expect(JSON.parse(response.body!)).toEqual({ message: 'Unknown command name' });
			expect(post).not.toHaveBeenCalled();
		});

		test('GIVEN a PING THEN answers PONG over HTTP', async () => {
			const { client, post } = makeRestClient(() => Promise.resolve(undefined));
			const response = new FakeResponse();
			await client.handle({ type: 1 } as APIInteraction, response);

			expect(response.statusCode).toBe(200);
			expect(JSON.parse(response.body!)).toEqual({ type: 1 });
			expect(post).not.toHaveBeenCalled();
		});
	});
});
