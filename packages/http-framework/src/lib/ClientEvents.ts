import type {
	APIApplicationCommandAutocompleteInteraction,
	APIApplicationCommandInteraction,
	APIMessageComponentInteraction,
	APIModalSubmitInteraction
} from 'discord-api-types/v10';
import type { Command } from './structures/Command.js';
import type { InteractionHandler } from './structures/InteractionHandler.js';

export interface ClientEventCommandContext {
	command: Command;
	interaction: APIApplicationCommandInteraction;
	/**
	 * The structure the command runs with. Reply through it, as the command would.
	 *
	 * @since 3.0.0
	 */
	structure: Command.ApplicationCommandInteraction;
}

export interface ClientEventAutocompleteContext {
	command: Command;
	interaction: APIApplicationCommandAutocompleteInteraction;
	/**
	 * The structure the autocomplete runs with. Reply through it, as the command would.
	 *
	 * @since 3.0.0
	 */
	structure: Command.AutocompleteInteraction;
}

export interface ClientEventInteractionHandlerContext {
	handler: InteractionHandler;
	interaction: APIMessageComponentInteraction | APIModalSubmitInteraction;
	/**
	 * The structure the handler runs with. Reply through it, as the handler would.
	 *
	 * @since 3.0.0
	 */
	structure: InteractionHandler.Interaction;
}

export interface ClientEvents {
	error: [error: unknown];
	commandNameMissing: [structure: Command.AutocompleteInteraction];
	commandNameUnknown: [structure: Command.ApplicationCommandInteraction | Command.AutocompleteInteraction];
	commandMethodUnknown: [context: ClientEventCommandContext];
	commandRun: [context: ClientEventCommandContext];
	commandSuccess: [context: ClientEventCommandContext, value: unknown];
	commandError: [error: unknown, context: ClientEventCommandContext];
	commandFinish: [context: ClientEventCommandContext];
	autocompleteRun: [context: ClientEventAutocompleteContext];
	autocompleteSuccess: [context: ClientEventAutocompleteContext, value: unknown];
	autocompleteError: [error: unknown, context: ClientEventAutocompleteContext];
	autocompleteFinish: [context: ClientEventAutocompleteContext];
	interactionHandlerNameInvalid: [structure: InteractionHandler.Interaction];
	interactionHandlerNameUnknown: [structure: InteractionHandler.Interaction];
	interactionHandlerRun: [context: ClientEventInteractionHandlerContext];
	interactionHandlerSuccess: [context: ClientEventInteractionHandlerContext, value: unknown];
	interactionHandlerError: [error: unknown, context: ClientEventInteractionHandlerContext];
	interactionHandlerFinish: [context: ClientEventInteractionHandlerContext];
}

export type MappedClientEvents = { [K in keyof ClientEvents]: ClientEvents[K] };
