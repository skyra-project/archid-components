import { container } from '@sapphire/pieces';
import type { AsyncResult } from '@sapphire/result';
import {
	InteractionResponseType,
	Routes,
	type APIChatInputApplicationCommandInteraction,
	type APIMessageApplicationCommandInteraction,
	type APIUserApplicationCommandInteraction,
	type RESTPostAPIInteractionFollowupResult
} from 'discord-api-types/v10';
import type { AsyncDiscordResult, ReplyError } from '../../../utils/util-types.js';
import { resultFromDiscord } from '../../../utils/util.js';
import { Message, PartialMessage } from '../../Message.js';
import { trackResponse } from '../../common/responses.js';
import { BaseInteraction } from './BaseInteraction.js';
import type {
	DeferResponseData,
	DeferResponseOptions,
	FollowupOptions,
	MessageResponseData,
	MessageResponseOptions,
	ModalResponseData,
	ModalResponseOptions
} from './common.js';

export type BaseCommandInteractionType =
	| APIChatInputApplicationCommandInteraction
	| APIUserApplicationCommandInteraction
	| APIMessageApplicationCommandInteraction;

export class CommandInteraction<T extends BaseCommandInteractionType> extends BaseInteraction<T> {
	/**
	 * Responds to the interaction with a message.
	 * @param options The data to be sent.
	 */
	public reply(options: MessageResponseOptions): AsyncResult<PartialMessage<this>, ReplyError> {
		const { files, ...data } = options;
		const body: MessageResponseData = { type: InteractionResponseType.ChannelMessageWithSource, data };
		return this._sendReply(body, files).map(() => new PartialMessage(this));
	}

	/**
	 * ACK an interaction and edit a response later. The user sees a loading state.
	 * @param data The data to be sent, if any.
	 */
	public defer(data?: DeferResponseOptions): AsyncResult<PartialMessage<this>, ReplyError> {
		const body: DeferResponseData = { type: InteractionResponseType.DeferredChannelMessageWithSource, data };
		return this._sendReply(body).map(() => new PartialMessage(this));
	}

	/**
	 * Responds to the interaction with a popup modal.
	 * @param data The data to be sent.
	 */
	public showModal(data: ModalResponseOptions): AsyncResult<void, ReplyError> {
		const body: ModalResponseData = { type: InteractionResponseType.Modal, data };
		return this._sendReply(body);
	}

	/**
	 * Sends a follow-up message.
	 * @param data The data to be sent.
	 */
	public async followup({ files, ...body }: FollowupOptions): AsyncDiscordResult<Message<this>> {
		const result = await trackResponse(
			this,
			resultFromDiscord(
				container.rest.post(Routes.webhook(this.applicationId, this.token), {
					body,
					files,
					auth: false
				}) as Promise<RESTPostAPIInteractionFollowupResult>
			)
		);

		return result.map((message) => new Message(this, message));
	}
}
