import type { RawFile } from '@discordjs/rest';
import type { NonNullObject } from '@sapphire/utilities';

/**
 * Sends an interaction's initial response (reply, defer, update, modal or autocomplete result). Each
 * {@linkcode ClientOptions.replyMode} has its own: {@linkcode HttpInteractionResponder} answers Discord's HTTP request,
 * {@linkcode RestInteractionResponder} posts to the interaction callback endpoint.
 *
 * @since 3.0.0
 */
export abstract class InteractionResponder {
	/**
	 * Whether the initial response was sent, or is being sent.
	 */
	public abstract get replied(): boolean;

	/**
	 * Sends the initial response. It may throw synchronously, such as when the interaction was already replied to.
	 *
	 * @param interaction The interaction's id and token.
	 * @param data The interaction response, such as `{ type: InteractionResponseType.ChannelMessageWithSource, data }`.
	 * @param files The files to attach, if any.
	 */
	public abstract send(interaction: InteractionResponder.Target, data: NonNullObject, files?: RawFile[]): Promise<void>;
}

export namespace InteractionResponder {
	export interface Target {
		readonly id: string;
		readonly token: string;
	}
}
