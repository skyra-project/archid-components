import { REST, type RESTOptions } from '@discordjs/rest';
import { container } from '@sapphire/pieces';
import { isNullishOrEmpty } from '@sapphire/utilities';
import { AsyncEventEmitter } from '@vladfrangu/async_event_emitter';
import type { API, Client as GatewayClient } from '@discordjs/core';
import { GatewayDispatchEvents, InteractionType, type APIInteraction, type APIPrimaryEntryPointCommandInteraction } from 'discord-api-types/v10';
import { createServer, type IncomingMessage, type Server, type ServerOptions, type ServerResponse } from 'node:http';
import type { ListenOptions as NetListenOptions } from 'node:net';
import type { MappedClientEvents } from './ClientEvents.js';
import { GatewayResponse, type InteractionResponse } from './api/GatewayResponse.js';
import { HttpCodes } from './api/HttpCodes.js';
import type { IIdParser } from './components/IIdParser.js';
import { StringIdParser } from './components/StringIdParser.js';
import type { ApplicationCommandRegistry, RequestAuthPrefix } from './interactions/shared/ApplicationCommandRegistry.js';
import { CommandStore } from './structures/CommandStore.js';
import { InteractionHandlerStore } from './structures/InteractionHandlerStore.js';
import { ListenerStore } from './structures/ListenerStore.js';
import { ErrorMessages, Payloads } from './utils/constants.js';
import { makeKey, verifyBody, type Key } from './utils/security.js';
import { getSafeTextBody } from './utils/streams.js';

container.stores.register(new CommandStore());
container.stores.register(new InteractionHandlerStore());
container.stores.register(new ListenerStore());

export class Client extends AsyncEventEmitter<MappedClientEvents> {
	public server!: Server;
	public readonly id: string;
	public readonly bodySizeLimit: number;
	public readonly httpReplyOnError: boolean;
	#discordPublicKey: string | null;

	public constructor(options: ClientOptions = {}) {
		super();
		this.bodySizeLimit = options.bodySizeLimit ?? 1024 * 1024;
		this.httpReplyOnError = options.httpReplyOnError ?? !(options.core && isGatewayClient(options.core));
		this.#discordPublicKey = options.discordPublicKey ?? process.env.DISCORD_PUBLIC_KEY ?? null;

		const token = options.discordToken ?? process.env.DISCORD_TOKEN;
		const id = options.clientId ?? process.env.DISCORD_CLIENT_ID ?? (token ? Buffer.from(token.split('.')[0], 'base64').toString() : null);
		if (!id) throw new Error('The clientId cannot be empty when there is no discordToken to read it from');
		this.id = id;

		// The REST of a @discordjs/core client is used as it is; its token is only replaced when one is passed explicitly:
		if (options.core) {
			container.core = options.core;
			container.rest = options.core.rest;
			if (options.discordToken) container.rest.setToken(options.discordToken);
		} else {
			container.rest = new REST(options.restOptions);
			if (token) container.rest.setToken(token);
		}

		if (options.core && isGatewayClient(options.core)) {
			// Returning the promise lets core's `waitForAllListenersToComplete()` wait for the reply:
			options.core.on(GatewayDispatchEvents.InteractionCreate, ({ data }) =>
				this.handleGatewayInteraction(data).catch((error: unknown) => void this.emit('error', error))
			);
		}

		container.client = this;
		container.idParser ??= new StringIdParser();
		container.applicationCommandRegistry.setup({
			clientId: this.id,
			rest: container.rest,
			authPrefix: options.authPrefix
		});
	}

	/**
	 * Gets the application command registry.
	 *
	 * @since 2.0.0
	 * @returns The application command registry.
	 */
	public get registry() {
		return container.applicationCommandRegistry;
	}

	/**
	 * Loads all the commands.
	 * @param options The load options.
	 */
	public async load(options: LoadOptions = {}) {
		// Register the user directory if not null:
		if (options.baseUserDirectory !== null) {
			container.stores.registerPath(options.baseUserDirectory);
		}

		await container.stores.load();
	}

	/**
	 * Starts the HTTP server, listening for HTTP interactions.
	 * @param options The listen options.
	 */
	public async listen({ serverOptions, postPath, port, address, ...listenOptions }: ListenOptions) {
		if (!this.#discordPublicKey) throw new Error('The discordPublicKey cannot be empty');
		const key = await makeKey(this.#discordPublicKey);
		const path = postPath ?? process.env.HTTP_POST_PATH ?? '/';

		this.server = createServer(serverOptions ?? {});
		this.server.on('request', (request, response) => this.handleRawHttpMessage(request, response, path, key));

		return new Promise<void>((resolve) => this.server.listen({ ...listenOptions, port, host: address }, resolve));
	}

	protected async handleRawHttpMessage(request: IncomingMessage, response: ServerResponse, path: string, key: Key) {
		response.setHeader('Content-Type', 'application/json');

		if (request.url !== path) {
			response.statusCode = HttpCodes.NotFound;
			return response.end(ErrorMessages.NotFound);
		}

		if (request.method !== 'POST') {
			response.statusCode = HttpCodes.MethodNotAllowed;
			return response.end(ErrorMessages.UnsupportedHttpMethod);
		}

		const signature = request.headers['x-signature-ed25519'];
		const timestamp = request.headers['x-signature-timestamp'];

		if (isNullishOrEmpty(signature) || isNullishOrEmpty(timestamp)) {
			response.statusCode = HttpCodes.Unauthorized;
			return response.end(ErrorMessages.MissingSignatureInformation);
		}

		const result = await getSafeTextBody(request);
		if (result.isErr()) {
			response.statusCode = HttpCodes.BadRequest;
			return response.end(result.unwrapErr());
		}

		const body = result.unwrap();
		const valid = await verifyBody(body, signature, timestamp, key);
		if (!valid) {
			response.statusCode = HttpCodes.Unauthorized;
			return response.end(ErrorMessages.InvalidSignature);
		}

		return this.handleHttpMessage(JSON.parse(body) as Exclude<APIInteraction, APIPrimaryEntryPointCommandInteraction>, response);
	}

	/**
	 * Handles an interaction received from the gateway (`INTERACTION_CREATE`), sending its first response as
	 * `POST /interactions/{id}/{token}/callback` through {@linkcode GatewayResponse}. Called for every interaction when
	 * a gateway {@linkcode ClientOptions.core} client is passed; call it directly to feed interactions from elsewhere.
	 *
	 * @since 3.0.0
	 * @param interaction The interaction payload.
	 * @returns The response, ended once the handler finished.
	 */
	public async handleGatewayInteraction(interaction: APIInteraction): Promise<GatewayResponse> {
		const response = new GatewayResponse(container.rest, interaction);
		await this.handleHttpMessage(interaction as Exclude<APIInteraction, APIPrimaryEntryPointCommandInteraction>, response);
		return response;
	}

	protected async handleHttpMessage(
		interaction: Exclude<APIInteraction, APIPrimaryEntryPointCommandInteraction>,
		response: InteractionResponse
	): Promise<InteractionResponse> {
		if (interaction.type === InteractionType.Ping) {
			response.statusCode = HttpCodes.OK;
			return response.end(Payloads.Pong);
		}

		switch (interaction.type) {
			case InteractionType.ApplicationCommand:
				return container.stores.get('commands').runApplicationCommand(response, interaction);
			case InteractionType.ApplicationCommandAutocomplete:
				return container.stores.get('commands').runApplicationCommandAutocomplete(response, interaction);
			case InteractionType.MessageComponent:
			case InteractionType.ModalSubmit:
				return container.stores.get('interaction-handlers').runHandler(response, interaction);
			default: {
				response.statusCode = HttpCodes.NotImplemented;
				return response.end(ErrorMessages.UnknownInteractionType);
			}
		}
	}
}

/**
 * A `@discordjs/core` client: the gateway {@linkcode GatewayClient Client} from `@discordjs/core`, or the {@linkcode API}
 * from `@discordjs/core/http-only` (or `@discordjs/core`).
 *
 * @since 3.0.0
 */
export type CoreClient = GatewayClient | API;

function isGatewayClient(core: CoreClient): core is GatewayClient {
	return 'gateway' in core && typeof (core as GatewayClient).on === 'function';
}

export interface ClientOptions {
	/**
	 * A `@discordjs/core` client to reuse. Its REST is used instead of building one (so no token is needed here), and
	 * it is available as `container.core`. With a gateway client, the framework handles its `INTERACTION_CREATE`
	 * events through {@linkcode Client.handleGatewayInteraction}.
	 *
	 * @since 3.0.0
	 */
	core?: CoreClient;

	/**
	 * The public key from Discord, available under "General Information" after opening an application from
	 * [Discord's applications](https://discord.com/developers/applications). Required only by {@linkcode Client.listen}.
	 *
	 * @default process.env.DISCORD_PUBLIC_KEY
	 */
	discordPublicKey?: string;

	/**
	 * The Discord token used for authenticating requests outside of interaction responses. Without one (and without
	 * {@linkcode core}), only requests authorized by the interaction token work, and {@linkcode clientId} is required.
	 *
	 * @default process.env.DISCORD_TOKEN
	 */
	discordToken?: string;

	/**
	 * The options to be passed to the underlying REST library. Ignored when {@linkcode core} is passed.
	 */
	restOptions?: Partial<RESTOptions>;

	/**
	 * The body size limit in bytes.
	 * @default 1024 * 1024 // (1 MiB)
	 */
	bodySizeLimit?: number;

	/**
	 * Whether to reply with a 500 status code to Discord if an error occurs while processing an interaction.
	 *
	 * With a gateway {@linkcode core} client, the 500 sends nothing and ends the response, so an error listener that
	 * replies asynchronously could no longer answer; the default is then `false`.
	 * @default true, or false when {@linkcode core} is a gateway client
	 */
	httpReplyOnError?: boolean;

	/**
	 * The ID of the client.
	 *
	 * @default process.env.DISCORD_CLIENT_ID ?? Buffer.from(token.split('.')[0], 'base64').toString()
	 */
	clientId?: string;

	/**
	 * The prefix to use for authentication in REST calls.
	 * @default 'Bot'
	 * @since 2.0.0
	 */
	authPrefix?: RequestAuthPrefix;
}

export interface LoadOptions {
	/**
	 * The base user directory, if set to `null`, the library will not call {@link StoreRegistry.registerPath},
	 * meaning that you will need to manually set each folder for each store. Please read the aforementioned method's
	 * documentation for more information.
	 */
	baseUserDirectory?: string | null;
}

export interface ListenOptions extends Omit<NetListenOptions, 'path' | 'readableAll' | 'writableAll'> {
	/**
	 * The port at which the server will listen for requests.
	 */
	port: number;

	/**
	 * The address at which the server will be started.
	 */
	address?: string;

	/**
	 * The path the HTTP server will listen to.
	 * @default process.env.HTTP_POST_PATH ?? '/'
	 */
	postPath?: `/${string}`;

	/**
	 * The options to pass to the `createServer` function.
	 */
	serverOptions?: ServerOptions;
}

export namespace Client {
	export type Options = ClientOptions;
	export type PieceLoadOptions = LoadOptions;
	export type ServerListenOptions = ListenOptions;
}

declare module '@sapphire/pieces' {
	export interface StoreRegistryEntries {
		commands: CommandStore;
		'interaction-handlers': InteractionHandlerStore;
		listeners: ListenerStore;
	}

	export interface Container {
		client: Client;
		/**
		 * The `@discordjs/core` client passed as {@linkcode ClientOptions.core}, if any.
		 *
		 * @since 3.0.0
		 */
		core?: CoreClient;
		idParser: IIdParser;
		rest: REST;
		applicationCommandRegistry: ApplicationCommandRegistry;
	}
}
