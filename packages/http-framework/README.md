# `@skyra/http-framework`

A powerful framework for building your Discord bots over HTTP or the gateway, powered by [`node:http`], [`@discordjs/rest`], and [`@sapphire/pieces`].

## Features

-   Support for reloading and unloading commands
-   Support for attachment responses
-   Seamless integration with low-level libraries
-   Thin wrapper on top of raw data for maximum performance

## Usage

This library can handle both HTTP interactions and registering commands both globally and per guild using an integrated design powered by decorators.

### Command

The Command is a piece that runs for all chat input and context menu interactions, including auto-complete (since this one is sort of part of the former). Registering the commands happens with decorators, which take the [`discord-api-types`] JSON, an object with `toJSON()` (such as a builder), or a function without parameters returning either, called when the command loads:

```typescript
import { Command, RegisterCommand } from '@skyra/http-framework';

@RegisterCommand({ name: 'ping', description: 'Runs a network connection test with me' })
export class UserCommand extends Command {
	public override chatInputRun(interaction: Command.ChatInputInteraction) {
		return interaction.sendMessage({ content: 'Pong!' });
	}
}
```

You can also register subcommands via decorators:

```typescript
import { Command, RegisterCommand, RegisterSubcommand } from '@skyra/http-framework';
import { ApplicationCommandOptionType, type APIApplicationCommandSubcommandOption } from 'discord-api-types/v10';

@RegisterCommand({ name: 'math', description: 'Does some maths.' })
export class UserCommand extends Command {
	@RegisterSubcommand(buildSubcommand('add', 'Adds the first number to the second number'))
	public add(interaction: Command.ChatInputInteraction, { first, second }: Args) {
		return interaction.sendMessage({
			content: `The result is: ${first + second}`
		});
	}

	@RegisterSubcommand(buildSubcommand('subtract', 'Subtracts the second number from the first number'))
	public subtract(interaction: Command.ChatInputInteraction, { first, second }: Args) {
		return interaction.sendMessage({
			content: `The result is: ${first - second}`
		});
	}
}

function buildSubcommand(name: string, description: string): Omit<APIApplicationCommandSubcommandOption, 'type'> {
	return {
		name,
		description,
		options: [
			{ type: ApplicationCommandOptionType.Number, name: 'first', description: 'The first number.', required: true },
			{ type: ApplicationCommandOptionType.Number, name: 'second', description: 'The second number.', required: true }
		]
	};
}

interface Args {
	first: number;
	second: number;
}
```

### Client

The `Client` class contains the HTTP server, powered by [`node:http`], it also registers a handler that processes whether or not the HTTP request comes from Discord and processes the information accordingly, handling the heavyweight in the background.

```typescript
import { Client } from '@skyra/http-framework';

const client = new Client({
	discordToken: process.env.DISCORD_TOKEN,
	discordPublicKey: process.env.DISCORD_PUBLIC_KEY
});

// Load all the commands and message component handlers:
await client.load();

// Start up the HTTP server;
await client.listen({ port: 3000 });
```

To receive interactions from the gateway instead, pass a [`@discordjs/core`] client: the framework reuses its REST (no token is needed here), handles its `INTERACTION_CREATE` events, and sends each first response as `POST /interactions/{id}/{token}/callback`. The client is available as `container.core`, so a `Listener` can use `emitter: 'core'`.

```typescript
import { Client as CoreClient } from '@discordjs/core';
import { Client } from '@skyra/http-framework';

const core = new CoreClient({ rest, gateway });
const client = new Client({ core, clientId: process.env.DISCORD_CLIENT_ID });
await client.load();
await gateway.connect();
```

`@discordjs/core/http-only`'s `API` can be passed the same way, to share its REST with an HTTP bot.

### ApplicationCommandRegistry

The `ApplicationCommandRegistry` is `@skyra/http-framework`'s centralized registry and uses [`@discordjs/rest`] to register them in Discord.

```typescript
// Assuming you have the code above, and that you called `client.load()`:

// Register all global commands:
await client.registry.pushGlobalCommands();

// Register all the guild-restricted commands:
await client.registry.pushGuildRestrictedCommands();
```

Before each registration the commands are checked against Discord's limits (name and description lengths, at most 25 options and choices, 8,000 characters per command counting each field at its longest localization); a command that breaks one throws instead of being sent. `validateCommand` and `getCommandSize` are exported for scripts.

However, if you want to use the registry without the client, you can do so:

```typescript
import { applicationCommandRegistry } from '@skyra/http-framework';
import { REST } from '@discordjs/rest';

applicationCommandRegistry.setup({
	rest: new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN),
	clientId: process.env.DISCORD_CLIENT_ID
});

// Load all the commands:
await applicationCommandRegistry.loadCommands();

// Register all global commands:
await applicationCommandRegistry.pushGlobalCommands();

// Register all the guild-restricted commands:
await applicationCommandRegistry.pushGuildRestrictedCommands();
```

> **Note**: calling `applicationCommandRegistry.setup()` is not needed if you are using the `Client` class because it is
> already called automatically for you.

[`node:http`]: https://nodejs.org/api/http.html
[`@discordjs/rest`]: https://www.npmjs.com/package/@discordjs/rest
[`@sapphire/pieces`]: https://www.npmjs.com/package/@sapphire/pieces
[`@discordjs/core`]: https://www.npmjs.com/package/@discordjs/core
[`discord-api-types`]: https://www.npmjs.com/package/discord-api-types
