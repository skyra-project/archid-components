import { container } from '@sapphire/pieces';
import type { AsyncResult } from '@sapphire/result';
import {
	InteractionResponseType,
	Routes,
	type APIMessageComponentButtonInteraction,
	type APIMessageComponentSelectMenuInteraction,
	type RESTPostAPIInteractionFollowupResult
} from 'discord-api-types/v10';
import type { AsyncDiscordResult, ReplyError } from '../../../utils/util-types.js';
import { resultFromDiscord } from '../../../utils/util.js';
import { Message, PartialMessage } from '../../Message.js';
import { trackResponse } from '../../common/responses.js';
import { Data } from '../../common/symbols.js';
import { BaseInteraction } from './BaseInteraction.js';
import type {
	DeferResponseData,
	DeferResponseOptions,
	DeferUpdateResult,
	FollowupOptions,
	MessageResponseData,
	MessageResponseOptions,
	ModalResponseData,
	ModalResponseOptions,
	UpdateData,
	UpdateOptions
} from './common.js';

export type MessageComponentInteractionType = APIMessageComponentButtonInteraction | APIMessageComponentSelectMenuInteraction;

export abstract class MessageComponentInteraction<T extends MessageComponentInteractionType> extends BaseInteraction<T> {
	/**
	 * The message the interaction was attached to.
	 */
	public get message() {
		return this[Data].message;
	}

	/**
	 * ACK a button interaction and update it to a loading state.
	 */
	public deferUpdate(): AsyncResult<PartialMessage<this>, ReplyError> {
		const body: DeferUpdateResult = { type: InteractionResponseType.DeferredMessageUpdate };
		return this._sendReply(body).map(() => new PartialMessage(this));
	}

	/**
	 * Edits the original interaction message.
	 * @param options The data to be sent.
	 */
	public update(options?: UpdateOptions): AsyncResult<PartialMessage<this>, ReplyError> {
		const { files, ...data } = options ?? {};
		const body: UpdateData = { type: InteractionResponseType.UpdateMessage, data: options && data };
		return this._sendReply(body, files).map(() => new PartialMessage(this));
	}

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
