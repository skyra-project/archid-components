import { MessageFlags, PermissionFlagsBits } from 'discord-api-types/v10';
import { InteractionHandler } from './InteractionHandler.js';

/**
 * An {@linkcode InteractionHandler} for components and modals that act on a guild. Anyone who can see a message can
 * use its components, and Discord does not apply a command's permissions to them, so before {@linkcode handle} runs it
 * checks that:
 *
 * - the guild in the custom id ({@linkcode getGuildId}) is the guild the interaction comes from, so an id copied from
 *   another guild's message cannot act on that guild;
 * - the member has {@linkcode permissions} (or Administrator), read from the interaction's `member.permissions`.
 *
 * Otherwise it replies with {@linkcode deny}.
 *
 * @since 3.0.0
 * @example
 * ```typescript
 * // custom id `automod.reset.<guildId>.<rule>`, parsed by the default StringIdParser into [action, guildId, ...args]
 * export class UserHandler extends GuardedHandler {
 * 	public readonly permissions = PermissionFlagsBits.ManageGuild;
 *
 * 	public handle(interaction: GuardedHandler.Interaction, [action, , rule]: string[]) {
 * 		return interaction.reply({ content: `${action} ${rule}` });
 * 	}
 * }
 * ```
 */
export abstract class GuardedHandler<
	Content = unknown,
	Options extends InteractionHandler.Options = InteractionHandler.Options
> extends InteractionHandler<Options> {
	/**
	 * The permissions the member must have, Administrator passes regardless. `0n` checks the guild only.
	 */
	public abstract readonly permissions: bigint;

	public override run(interaction: GuardedHandler.Interaction, content: Content): unknown {
		return this.isAllowed(interaction, content) ? this.handle(interaction, content) : this.deny(interaction, content);
	}

	/**
	 * Runs the handler once the checks passed.
	 *
	 * @param interaction The interaction.
	 * @param content The custom id's content, as read by `container.idParser`.
	 */
	public abstract handle(interaction: GuardedHandler.Interaction, content: Content): unknown;

	/**
	 * Reads the guild id from the custom id's content. The default fits the {@linkcode StringIdParser} layout
	 * `<name>.<action>.<guildId>.<args…>` (content `[action, guildId, ...args]`); override it for other layouts.
	 *
	 * @param content The custom id's content.
	 * @returns The guild id, or `null` if the content has none.
	 */
	protected getGuildId(content: Content): string | null {
		return Array.isArray(content) && typeof content[1] === 'string' ? content[1] : null;
	}

	/**
	 * Replies when a check failed: ephemeral, mentioning nobody. Override it to localize the message.
	 *
	 * @param interaction The interaction.
	 * @param _content The custom id's content.
	 */
	protected deny(interaction: GuardedHandler.Interaction, _content: Content): unknown {
		return interaction.reply({
			content: 'You do not have permission to use this.',
			flags: MessageFlags.Ephemeral,
			allowed_mentions: { parse: [] }
		});
	}

	/**
	 * Whether the interaction comes from the custom id's guild, from a member with {@linkcode permissions}.
	 *
	 * @param interaction The interaction.
	 * @param content The custom id's content.
	 */
	protected isAllowed(interaction: GuardedHandler.Interaction, content: Content): boolean {
		const guildId = this.getGuildId(content);
		if (guildId === null || guildId !== interaction.guildId) return false;

		const permissions = interaction.member?.permissions;
		if (!permissions) return false;

		const bits = BigInt(permissions);
		return (bits & PermissionFlagsBits.Administrator) !== 0n || (bits & this.permissions) === this.permissions;
	}
}

export namespace GuardedHandler {
	export type Interaction = InteractionHandler.Interaction;
	export type LoaderContext = InteractionHandler.LoaderContext;
	export type Options = InteractionHandler.Options;
}
