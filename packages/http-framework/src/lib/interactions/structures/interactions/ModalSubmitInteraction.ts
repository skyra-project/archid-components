import { container } from '@sapphire/pieces';
import type { AsyncResult } from '@sapphire/result';
import { InteractionResponseType, Routes, type APIModalSubmitInteraction, type RESTPostAPIInteractionFollowupResult } from 'discord-api-types/v10';
import type { AsyncDiscordResult, ReplyError } from '../../utils/util-types.js';
import { resultFromDiscord } from '../../utils/util.js';
import { Message, PartialMessage } from '../Message.js';
import { trackResponse } from '../common/responses.js';
import { Data } from '../common/symbols.js';
import { BaseInteraction } from './base/BaseInteraction.js';
import type {
	DeferResponseData,
	DeferResponseOptions,
	DeferUpdateResult,
	FollowupOptions,
	MessageResponseData,
	MessageResponseOptions,
	UpdateData,
	UpdateOptions
} from './base/common.js';

export class ModalSubmitInteraction extends BaseInteraction<ModalSubmitInteraction.Type> {
	/**
	 * The message the interaction was attached to, if any.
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
	 * Edits the message the modal was opened from.
	 * @param options The data to be sent, if any.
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

export namespace ModalSubmitInteraction {
	export type Type = APIModalSubmitInteraction;
}
