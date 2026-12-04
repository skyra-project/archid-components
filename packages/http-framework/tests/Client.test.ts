import type { Client as GatewayClient } from '@discordjs/core';
import type { REST } from '@discordjs/rest';
import { GatewayDispatchEvents, InteractionResponseType, MessageFlags, Routes } from 'discord-api-types/v10';
import { Client, Command, GatewayResponse, InteractionHandler, RegisterCommand, container } from '../src/index.js';
import { ChatInputApplicationCommandInteractionData, MessageComponentButtonInteractionData } from './shared.js';

function makeRest() {
	const rest = { post: vi.fn(async () => undefined), setToken: vi.fn() };
	return { rest, typed: rest as unknown as REST };
}

function makeGatewayCore(rest: REST) {
	const on = vi.fn();
	return { core: { rest, gateway: {}, on } as unknown as GatewayClient, on };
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

		test('GIVEN a gateway core client THEN reuses its REST and handles INTERACTION_CREATE', () => {
			const { typed } = makeRest();
			const { core, on } = makeGatewayCore(typed);
			new Client({ clientId: '1', core });

			expect(container.rest).toBe(typed);
			expect(container.core).toBe(core);
			expect(on).toHaveBeenCalledExactlyOnceWith(GatewayDispatchEvents.InteractionCreate, expect.any(Function));
		});

		test('GIVEN INTERACTION_CREATE THEN the listener returns the pending reply, so core can wait for it', async () => {
			const { typed } = makeRest();
			const { core, on } = makeGatewayCore(typed);
			new Client({ clientId: '1', core });

			const listener = on.mock.calls[0][1] as (event: { data: unknown }) => unknown;
			const pending = listener({ data: { type: 1, id: '1', token: 'token' } });
			expect(pending).toBeInstanceOf(Promise);
			await expect(pending).resolves.toBeInstanceOf(GatewayResponse);
		});

		test('GIVEN an http-only core API THEN reuses its REST without subscribing', () => {
			const { rest, typed } = makeRest();
			new Client({ clientId: '1', core: { rest: typed } as never });

			expect(container.rest).toBe(typed);
			expect(rest.setToken).not.toHaveBeenCalled();
		});

		test('GIVEN no httpReplyOnError THEN it is false only with a gateway core client', () => {
			const { typed } = makeRest();
			expect(new Client({ clientId: '1' }).httpReplyOnError).toBe(true);
			expect(new Client({ clientId: '1', core: { rest: typed } as never }).httpReplyOnError).toBe(true);
			expect(new Client({ clientId: '1', core: makeGatewayCore(typed).core }).httpReplyOnError).toBe(false);
			expect(new Client({ clientId: '1', core: makeGatewayCore(typed).core, httpReplyOnError: true }).httpReplyOnError).toBe(true);
		});
	});

	// Skyra captures errors in `commandError`/`interactionHandlerError` and replies with the event id; `error` comes
	// after them, and with `httpReplyOnError: false` (the gateway default) the framework leaves the response to them.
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
			const { typed } = makeRest();
			new Client({ clientId: '1', core: makeGatewayCore(typed).core });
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
			const { rest, typed } = makeRest();
			// No httpReplyOnError: it defaults to false with a gateway core client.
			const client = new Client({ clientId: '1', core: makeGatewayCore(typed).core });

			const order: string[] = [];
			client.on(event as 'commandError', async (_error, context) => {
				order.push(event);
				await Promise.resolve(); // e.g. captureException
				context.response.end(JSON.stringify(reply));
			});
			client.on('error', () => order.push('error'));

			await client.handleGatewayInteraction(interaction);
			await client.waitForAllListenersToComplete();

			expect(order).toEqual([event, 'error']);
			expect(rest.post).toHaveBeenCalledExactlyOnceWith(Routes.interactionCallback(interaction.id, interaction.token), {
				body: reply,
				files: undefined,
				auth: false
			});
		});
	});
});
