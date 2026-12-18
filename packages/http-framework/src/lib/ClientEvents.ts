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
	/**
	 * An autocomplete interaction without a command name, answered with 400. A listener may reply instead, but only by starting the reply synchronously, before any `await`: the
	 * request is answered right after the listeners are called.
	 */
	commandNameMissing: [structure: Command.AutocompleteInteraction];
	/**
	 * A command or autocomplete interaction for an unknown command, answered with 501. A listener may reply instead, but only by starting the reply synchronously, before any `await`: the
	 * request is answered right after the listeners are called.
	 */
	commandNameUnknown: [structure: Command.ApplicationCommandInteraction | Command.AutocompleteInteraction];
	/**
	 * A command whose subcommand or type has no method to run, answered with 501. A listener may reply instead, but only by starting the reply synchronously, before any `await`: the
	 * request is answered right after the listeners are called.
	 */
	commandMethodUnknown: [context: ClientEventCommandContext];
	commandRun: [context: ClientEventCommandContext];
	/**
	 * A command that ran without throwing or returning an error, and whose responses all succeeded.
	 */
	commandSuccess: [context: ClientEventCommandContext, value: unknown];
	/**
	 * Emitted once for the error a command threw or returned, and once for each of its responses that failed, even one
	 * it neither awaited nor returned.
	 */
	commandError: [error: unknown, context: ClientEventCommandContext];
	commandFinish: [context: ClientEventCommandContext];
	autocompleteRun: [context: ClientEventAutocompleteContext];
	autocompleteSuccess: [context: ClientEventAutocompleteContext, value: unknown];
	/**
	 * Emitted like {@linkcode ClientEvents.commandError}, for an autocomplete.
	 */
	autocompleteError: [error: unknown, context: ClientEventAutocompleteContext];
	autocompleteFinish: [context: ClientEventAutocompleteContext];
	/**
	 * A component or modal whose custom id the id parser can't read, answered with 400. A listener may reply instead, but only by starting the reply synchronously, before any `await`: the
	 * request is answered right after the listeners are called.
	 */
	interactionHandlerNameInvalid: [structure: InteractionHandler.Interaction];
	/**
	 * A component or modal whose custom id names no handler, answered with 501. A listener may reply instead, but only by starting the reply synchronously, before any `await`: the
	 * request is answered right after the listeners are called.
	 */
	interactionHandlerNameUnknown: [structure: InteractionHandler.Interaction];
	interactionHandlerRun: [context: ClientEventInteractionHandlerContext];
	interactionHandlerSuccess: [context: ClientEventInteractionHandlerContext, value: unknown];
	/**
	 * Emitted like {@linkcode ClientEvents.commandError}, for a component or modal handler.
	 */
	interactionHandlerError: [error: unknown, context: ClientEventInteractionHandlerContext];
	interactionHandlerFinish: [context: ClientEventInteractionHandlerContext];
}

export type MappedClientEvents = { [K in keyof ClientEvents]: ClientEvents[K] };
