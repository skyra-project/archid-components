import type { ServerResponse } from 'node:http';
import { container } from '@sapphire/pieces';
import { AsyncResult, type Result } from '@sapphire/result';
import {
	ApplicationCommandType,
	ComponentType,
	InteractionType,
	type APIChatInputApplicationCommandInteraction,
	type APIMessageApplicationCommandInteraction,
	type APIMessageComponentButtonInteraction,
	type APIUserApplicationCommandInteraction
} from 'discord-api-types/v10';
import { HttpCodes } from '../../api/HttpCodes.js';
import { ErrorMessages } from '../../utils/constants.js';
import { settleResponses } from '../structures/common/responses.js';
import {
	AutocompleteInteraction,
	ChatInputCommandInteraction,
	MessageComponentButtonInteraction,
	MessageComponentChannelSelectInteraction,
	MessageComponentMentionableSelectInteraction,
	MessageComponentRoleSelectInteraction,
	MessageComponentStringSelectInteraction,
	MessageComponentUserSelectInteraction,
	MessageContextMenuCommandInteraction,
	ModalSubmitInteraction,
	UserContextMenuCommandInteraction,
	type BaseInteractionType
} from '../structures/interactions/index.js';
import { HttpInteractionResponder } from '../structures/responders/HttpInteractionResponder.js';
import type { InteractionResponder } from '../structures/responders/InteractionResponder.js';
import { RestInteractionResponder } from '../structures/responders/RestInteractionResponder.js';
import type { DiscordError } from './util-types.js';

export function makeInteraction<T extends BaseInteractionType>(responder: InteractionResponder, interaction: T): TransformRaw<T>;
export function makeInteraction(responder: InteractionResponder, interaction: BaseInteractionType) {
	switch (interaction.type) {
		case InteractionType.ApplicationCommand: {
			switch (interaction.data.type) {
				case ApplicationCommandType.ChatInput:
					return new ChatInputCommandInteraction(responder, interaction as APIChatInputApplicationCommandInteraction);
				case ApplicationCommandType.User:
					return new UserContextMenuCommandInteraction(responder, interaction as APIUserApplicationCommandInteraction);
				case ApplicationCommandType.Message:
					return new MessageContextMenuCommandInteraction(responder, interaction as APIMessageApplicationCommandInteraction);
				case ApplicationCommandType.PrimaryEntryPoint:
					throw new Error('PrimaryEntryPoint is not supported');
				default:
					throw new Error('Unknown application command type');
			}
		}
		case InteractionType.MessageComponent:
			switch (interaction.data.component_type) {
				case ComponentType.Button:
					return new MessageComponentButtonInteraction(responder, interaction as APIMessageComponentButtonInteraction);
				case ComponentType.ChannelSelect:
					return new MessageComponentChannelSelectInteraction(responder, interaction as MessageComponentChannelSelectInteraction.Type);
				case ComponentType.MentionableSelect:
					return new MessageComponentMentionableSelectInteraction(
						responder,
						interaction as MessageComponentMentionableSelectInteraction.Type
					);
				case ComponentType.RoleSelect:
					return new MessageComponentRoleSelectInteraction(responder, interaction as MessageComponentRoleSelectInteraction.Type);
				case ComponentType.StringSelect:
					return new MessageComponentStringSelectInteraction(responder, interaction as MessageComponentStringSelectInteraction.Type);
				case ComponentType.UserSelect:
					return new MessageComponentUserSelectInteraction(responder, interaction as MessageComponentUserSelectInteraction.Type);
				default:
					throw new Error('Unknown message component type');
			}
		case InteractionType.ApplicationCommandAutocomplete:
			return new AutocompleteInteraction(responder, interaction);
		case InteractionType.ModalSubmit:
			return new ModalSubmitInteraction(responder, interaction);
	}
}

export type TransformRaw<T extends BaseInteractionType> = T extends AutocompleteInteraction.Type
	? AutocompleteInteraction
	: T extends ChatInputCommandInteraction.Type
		? ChatInputCommandInteraction
		: T extends UserContextMenuCommandInteraction.Type
			? UserContextMenuCommandInteraction
			: T extends MessageContextMenuCommandInteraction.Type
				? MessageContextMenuCommandInteraction
				: T extends MessageComponentButtonInteraction.Type
					? MessageComponentButtonInteraction
					: T extends MessageComponentChannelSelectInteraction.Type
						? MessageComponentChannelSelectInteraction
						: T extends MessageComponentMentionableSelectInteraction.Type
							? MessageComponentMentionableSelectInteraction
							: T extends MessageComponentRoleSelectInteraction.Type
								? MessageComponentRoleSelectInteraction
								: T extends MessageComponentStringSelectInteraction.Type
									? MessageComponentStringSelectInteraction
									: T extends MessageComponentUserSelectInteraction.Type
										? MessageComponentUserSelectInteraction
										: T extends ModalSubmitInteraction.Type
											? ModalSubmitInteraction
											: never;

/**
 * Wraps a routed interaction for its handler, or answers the request when its type has no structure. With
 * `replyMode: 'rest'` the structure replies through the callback endpoint, and the request is answered 202 here.
 *
 * @param response The HTTP request.
 * @param interaction The raw interaction.
 * @returns The structure, or `null` if the request was answered with an error.
 */
export function acceptInteraction<T extends BaseInteractionType>(response: ServerResponse, interaction: T): TransformRaw<T> | null {
	if (container.client.replyMode === 'http') return wrapInteraction(new HttpInteractionResponder(response), response, interaction);

	const structure = wrapInteraction(new RestInteractionResponder(), response, interaction);
	if (structure !== null) {
		response.statusCode = HttpCodes.Accepted;
		response.removeHeader('Content-Type');
		response.end();
	}

	return structure;
}

/**
 * Answers an interaction the router can't run (unknown name, invalid custom id), after `emit` hands its structure to
 * the listeners. The structure replies over HTTP; if a listener replied synchronously, that reply is kept.
 *
 * @param response The HTTP request to answer.
 * @param interaction The raw interaction.
 * @param statusCode The status to answer with.
 * @param body The JSON body to answer with.
 * @param emit Emits the event with the structure.
 */
export function rejectInteraction<T extends BaseInteractionType>(
	response: ServerResponse,
	interaction: T,
	statusCode: number,
	body: string,
	emit: (structure: TransformRaw<T>) => void
): ServerResponse {
	const structure = wrapInteraction(new HttpInteractionResponder(response), response, interaction);
	if (structure === null) return response;

	emit(structure);
	if (structure.replied) return response;

	response.statusCode = statusCode;
	return response.end(body);
}

function wrapInteraction<T extends BaseInteractionType>(
	responder: InteractionResponder,
	response: ServerResponse,
	interaction: T
): TransformRaw<T> | null {
	try {
		return makeInteraction(responder, interaction);
	} catch (error) {
		container.client.emit('error', error);
		if (!response.writableEnded) {
			response.statusCode = HttpCodes.NotImplemented;
			response.end(ErrorMessages.UnknownInteractionType);
		}

		return null;
	}
}

/**
 * Handles a received error. This function must only be called if the HTTP
 * interaction was not replied to.
 *
 * This function has a special case for string errors, which are translated to a
 * regular message with content as the error.
 *
 * When an error is thrown, the error is emitted in client, and a generic error
 * message is sent back to Discord.
 * @param response The HTTP request we can response to.
 * @param error The error to handle.
 * @param replied Whether the interaction's structure started a reply, which may still be streaming its files.
 * @returns The response object.
 */
export function handleError(response: ServerResponse, error: unknown, replied = false): ServerResponse {
	container.client.emit('error', error);

	if (!container.client.httpReplyOnError || replied || response.writableEnded || response.destroyed) return response;

	response.statusCode = HttpCodes.InternalServerError;
	return response.end(ErrorMessages.InternalError);
}

export function resultFromDiscord<T>(promise: Promise<T>): AsyncResult<T, DiscordError> {
	return AsyncResult.from<T, DiscordError>(promise);
}

/**
 * Reports how a command, autocomplete or handler ran, once its responses settled. The error it threw or returned, and
 * each of its responses that failed, even one it neither awaited nor returned, go to `onError` and to
 * {@linkcode handleError}, each error once. With none, its value goes to `onSuccess`.
 *
 * @param response The HTTP request.
 * @param structure The interaction the run responded to.
 * @param result The run's outcome.
 * @param onSuccess Emits the success event.
 * @param onError Emits the error event.
 */
export async function reportRun(
	response: ServerResponse,
	structure: { readonly replied: boolean },
	result: Result<unknown, unknown>,
	onSuccess: (value: unknown) => void,
	onError: (error: unknown) => void
): Promise<void> {
	const failed = await settleResponses(structure);
	const errors = result.match({
		ok: () => failed,
		err: (error) => [error, ...failed.filter((entry) => entry !== error)]
	});

	if (errors.length === 0) {
		onSuccess(result.unwrap());
		return;
	}

	for (const error of errors) {
		onError(error);
		handleError(response, error, structure.replied);
	}
}
