import { container, VirtualPath } from '@sapphire/pieces';
import { InteractionResponseType, MessageFlags, PermissionFlagsBits, type APIMessageComponentButtonInteraction } from 'discord-api-types/v10';
import { GuardedHandler, HttpInteractionResponder, makeInteraction } from '../../src/index.js';
import { makeResponse, MessageComponentButtonInteractionData } from '../shared.js';

const GuildId = MessageComponentButtonInteractionData.guild_id!;
const Denied = JSON.stringify({
	type: InteractionResponseType.ChannelMessageWithSource,
	data: { content: 'You do not have permission to use this.', flags: MessageFlags.Ephemeral, allowed_mentions: { parse: [] } }
});

class ManageGuildHandler extends GuardedHandler<string[]> {
	public readonly permissions = PermissionFlagsBits.ManageGuild;
	public readonly handle = vi.fn<(interaction: GuardedHandler.Interaction, content: string[]) => unknown>();
}

function makeHandler<T extends GuardedHandler<any>>(Handler: new (context: GuardedHandler.LoaderContext) => T) {
	return new Handler({ name: 'test', path: VirtualPath, root: VirtualPath, store: container.stores.get('interaction-handlers') });
}

function run(handler: GuardedHandler<any>, content: unknown, overrides: Partial<APIMessageComponentButtonInteraction> = {}, permissions?: bigint) {
	const response = makeResponse();
	const end = vi.spyOn(response, 'end');
	const data = { ...MessageComponentButtonInteractionData, ...overrides };
	if (permissions !== undefined) data.member = { ...data.member!, permissions: permissions.toString() };

	const interaction = makeInteraction(new HttpInteractionResponder(response), data);
	handler.run(interaction, content);
	return { end, interaction };
}

describe('GuardedHandler', () => {
	test('GIVEN the guild and the permission THEN runs handle', () => {
		const handler = makeHandler(ManageGuildHandler);
		const { end, interaction } = run(
			handler,
			['reset', GuildId, 'capitals'],
			{},
			PermissionFlagsBits.ManageGuild | PermissionFlagsBits.SendMessages
		);

		expect(handler.handle).toHaveBeenCalledExactlyOnceWith(interaction, ['reset', GuildId, 'capitals']);
		expect(end).not.toHaveBeenCalled();
	});

	test('GIVEN Administrator without the permission THEN runs handle', () => {
		const handler = makeHandler(ManageGuildHandler);
		run(handler, ['reset', GuildId], {}, PermissionFlagsBits.Administrator);

		expect(handler.handle).toHaveBeenCalledOnce();
	});

	test('GIVEN a missing permission THEN denies', () => {
		const handler = makeHandler(ManageGuildHandler);
		const { end } = run(handler, ['reset', GuildId], {}, PermissionFlagsBits.SendMessages);

		expect(handler.handle).not.toHaveBeenCalled();
		expect(end).toHaveBeenCalledExactlyOnceWith(Denied);
	});

	test("GIVEN another guild's custom id THEN denies", () => {
		const handler = makeHandler(ManageGuildHandler);
		const { end } = run(handler, ['reset', '1', 'capitals'], {}, PermissionFlagsBits.Administrator);

		expect(handler.handle).not.toHaveBeenCalled();
		expect(end).toHaveBeenCalledExactlyOnceWith(Denied);
	});

	test('GIVEN a direct message THEN denies', () => {
		const handler = makeHandler(ManageGuildHandler);
		const { end } = run(handler, ['reset', GuildId], {
			guild_id: undefined,
			member: undefined,
			user: MessageComponentButtonInteractionData.member!.user
		});

		expect(handler.handle).not.toHaveBeenCalled();
		expect(end).toHaveBeenCalledOnce();
	});

	test('GIVEN an overridden guild lookup THEN uses it', () => {
		class DecodedHandler extends GuardedHandler<{ guildId: string }> {
			public readonly permissions = 0n;
			public readonly handle = vi.fn();

			protected override getGuildId(content: { guildId: string }) {
				return content.guildId;
			}
		}

		const handler = makeHandler(DecodedHandler);
		run(handler, { guildId: GuildId }, {}, PermissionFlagsBits.SendMessages);

		expect(handler.handle).toHaveBeenCalledOnce();
	});
});
