import { container, Store } from '@sapphire/pieces';
import { Result } from '@sapphire/result';
import type { APIMessageComponentInteraction, APIModalSubmitInteraction } from 'discord-api-types/v10';
import type { ServerResponse } from 'node:http';
import { HttpCodes } from '../api/HttpCodes.js';
import { acceptInteraction, handleError, rejectInteraction } from '../interactions/utils/util.js';
import { ErrorMessages } from '../utils/constants.js';
import { InteractionHandler } from './InteractionHandler.js';

export class InteractionHandlerStore extends Store<InteractionHandler, 'interaction-handlers'> {
	public constructor() {
		super(InteractionHandler, { name: 'interaction-handlers' });
	}

	public async runHandler(
		response: ServerResponse,
		interaction: APIMessageComponentInteraction | APIModalSubmitInteraction
	): Promise<ServerResponse> {
		const parsed = container.idParser.run(interaction.data.custom_id);
		if (parsed === null) {
			return rejectInteraction(response, interaction, HttpCodes.BadRequest, ErrorMessages.InvalidCustomId, (structure) =>
				container.client.emit('interactionHandlerNameInvalid', structure)
			);
		}

		const handler = this.get(parsed.name);
		if (!handler) {
			return rejectInteraction(response, interaction, HttpCodes.NotImplemented, ErrorMessages.UnknownHandlerName, (structure) =>
				container.client.emit('interactionHandlerNameUnknown', structure)
			);
		}

		const structure = acceptInteraction(response, interaction);
		if (structure === null) return response;

		const context = { handler, interaction, structure };
		container.client.emit('interactionHandlerRun', context);
		const result = await Result.fromAsync(() => handler.run(structure, parsed.content));
		result
			.inspect((value) => container.client.emit('interactionHandlerSuccess', context, value))
			.inspectErr(
				(error) => (container.client.emit('interactionHandlerError', error, context), handleError(response, error, structure.replied))
			);

		container.client.emit('interactionHandlerFinish', context);
		return response;
	}
}
