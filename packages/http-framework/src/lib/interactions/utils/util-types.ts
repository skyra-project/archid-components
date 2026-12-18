import type { DiscordAPIError, HTTPError, RawFile } from '@discordjs/rest';
import type { APIInteraction, APIPingInteraction } from 'discord-api-types/v10';

export type AddFiles<T> = T & { files?: RawFile[] };

export type AbortError = Error & { name: 'AbortError' };
export type DiscordError = HTTPError | DiscordAPIError | AbortError;

/**
 * Why a response failed: a {@linkcode DiscordError} from Discord, or an `Error` when the HTTP request was already
 * answered or its connection closed. Every response method (`reply`, `defer`, `update`, `showModal`, `followup`, and
 * editing or deleting a response's message) fails with it.
 */
export type ResponseError = DiscordError | Error;

export type NonPingInteraction = Exclude<APIInteraction, APIPingInteraction>;
