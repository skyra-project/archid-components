import type { REST } from '@discordjs/rest';
import { InteractionResponseType, MessageFlags, type APIInteraction } from 'discord-api-types/v10';
import type { ServerResponse } from 'node:http';
import { EventEmitter } from 'node:events';
import { Client, Command, InteractionHandler, RegisterCommand, container } from '../src/index.js';
import { ChatInputApplicationCommandInteractionData, MessageComponentButtonInteractionData } from './shared.js';

function makeRest() {
	const rest = { setToken: vi.fn() };
	return { rest, typed: rest as unknown as REST };
}

// The part of `ServerResponse` the framework touches, recording the body it ends with.
class FakeResponse extends EventEmitter {
	public statusCode = 200;
	public writableEnded = false;
	public closed = false;
	public body: string | undefined;

	public setHeader() {
		return this;
	}

	public end(body?: string) {
		this.writableEnded = true;
		this.closed = true;
		this.body = body;
		this.emit('close');
		return this;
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
				context.response.end(JSON.stringify(reply));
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
});
