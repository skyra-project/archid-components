# `@skyra/http-framework`

A powerful HTTP framework for building your Discord bots, powered by [`node:http`], [`@discordjs/rest`], and
[`@sapphire/pieces`].

## Features

- Receive Discord interactions over HTTP without a Gateway connection. The server verifies request signatures and
  answers Discord's pings.
- Define slash commands, subcommand groups, and user or message context menus with decorators.
- The registry checks Discord's command limits before publishing commands globally or to selected guilds.
- Route autocomplete requests, button clicks, select menus, and modal submissions to handlers.
- Reply directly over HTTP or through Discord's REST API, defer a response, and send attachments. Every response returns
  a `Result`, and every failed one reaches the error events.
- Reload or unload individual commands without restarting the HTTP server.

## Usage

### Command

A `Command` is a piece that runs for chat input commands, context menu commands and their autocomplete requests. It is
registered with decorators, which take the command as JSON, a [`@discordjs/builders`] builder, or a callback that
receives one:

```typescript
import { Command, RegisterCommand } from '@skyra/http-framework';
import { MessageFlags } from 'discord-api-types/v10';

@RegisterCommand((builder) =>
	builder
		.setName('echo')
		.setDescription('Repeats a message')
		.addStringOption((option) => option.setName('message').setDescription('The message to repeat').setRequired(true))
		.addBooleanOption((option) => option.setName('hidden').setDescription('Whether only you see it'))
)
export class UserCommand extends Command {
	public override chatInputRun(interaction: Command.ChatInputInteraction, args: Args) {
		return interaction.reply({ content: args.message, flags: args.hidden ? MessageFlags.Ephemeral : undefined });
	}
}

interface Args {
	message: string;
	hidden?: boolean;
}
```

The second argument holds each option the user filled in, by name: strings, numbers and booleans as they are, and users,
channels, roles, mentionables and attachments resolved from the interaction (see `ArgumentTypes`). It also holds
`subCommand` and `subCommandGroup`, the names of the subcommand and group that ran, or `null`.

#### Subcommands

Register each subcommand on the method that runs it:

```typescript
import { SlashCommandSubcommandBuilder } from '@discordjs/builders';
import { Command, RegisterCommand, RegisterSubcommand } from '@skyra/http-framework';

@RegisterCommand((builder) => builder.setName('math').setDescription('Does some maths'))
export class UserCommand extends Command {
	@RegisterSubcommand(numbers('add', 'Adds two numbers'))
	public add(interaction: Command.ChatInputInteraction, { first, second }: Args) {
		return interaction.reply({ content: `The result is ${first + second}` });
	}

	@RegisterSubcommand(numbers('subtract', 'Subtracts the second number from the first'))
	public subtract(interaction: Command.ChatInputInteraction, { first, second }: Args) {
		return interaction.reply({ content: `The result is ${first - second}` });
	}
}

function numbers(name: string, description: string) {
	return new SlashCommandSubcommandBuilder()
		.setName(name)
		.setDescription(description)
		.addNumberOption((option) => option.setName('first').setDescription('The first number').setRequired(true))
		.addNumberOption((option) => option.setName('second').setDescription('The second number').setRequired(true));
}

interface Args {
	first: number;
	second: number;
}
```

`RegisterSubcommandGroup` registers a group, and `RegisterSubcommand`'s second parameter places a subcommand in one.
`RegisterUserCommand` and `RegisterMessageCommand` register context menu commands on the method that runs them.

### Interaction handlers

An `InteractionHandler` runs for the buttons, select menus and modals whose custom id names it. The default id parser,
`StringIdParser`, reads `name.value.value…`: the piece named `name` runs with the values as its second argument, or with
`null` when the id has none.

```typescript
import { InteractionHandler } from '@skyra/http-framework';

// Runs for the custom id `vote.yes`, with ['yes'].
export class UserHandler extends InteractionHandler {
	public run(interaction: InteractionHandler.ButtonInteraction, [choice]: string[]) {
		return interaction.update({ content: `You voted ${choice}` });
	}
}
```

To read another format, set `container.idParser` to your own `IIdParser` before creating the client.

### Responses

`reply`, `defer`, `update`, `showModal`, `followup`, and editing or deleting a response's message return an
`AsyncResult` from [`@sapphire/result`], an `Err` holding a `ResponseError` when Discord rejected the response or the
HTTP request was already answered. They never throw:

```typescript
const result = await interaction.reply({ content: 'Hello' });
if (result.isErr()) return;

const message = result.unwrap();
await message.update({ content: 'Hello again' });
```

The router also waits for every response a command or handler sent, awaited or not, and reports each failed one through
`commandError`, `autocompleteError` or `interactionHandlerError`, once, along with the error it threw or returned. A run
with a failed response emits the error event instead of the success event.

### Client

The `Client` class runs the HTTP server, powered by [`node:http`]. It checks that each request comes from Discord and
routes the interaction to its command or handler.

```typescript
import { Client } from '@skyra/http-framework';

const client = new Client({
	discordToken: process.env.DISCORD_TOKEN,
	discordPublicKey: process.env.DISCORD_PUBLIC_KEY
});

// Load all the commands, interaction handlers and listeners:
await client.load();

// Start up the HTTP server:
await client.listen({ port: 3000 });
```

A bot that also connects to the gateway can share its REST (and its rate limits) by passing it as `rest`, such as
`new Client({ rest: core.rest })` for a `@discordjs/core` client; interactions still arrive over HTTP only.

With `replyMode: 'rest'`, replies go to Discord's interaction callback endpoint through that REST: once the router finds
the command or handler, it answers Discord's HTTP request with 202 and runs it. Responses return a `Result` in either
mode.

### ApplicationCommandRegistry

The `ApplicationCommandRegistry` is `@skyra/http-framework`'s centralized registry and uses [`@discordjs/rest`] to
register the commands in Discord.

```typescript
// Assuming you have the code above, and that you called `client.load()`:

// Register all global commands:
await client.registry.pushGlobalCommands();

// Register all the guild-restricted commands:
await client.registry.pushGuildRestrictedCommands();
```

Before each registration the commands are checked against Discord's limits (name and description lengths, at most 25
options and choices, 8,000 characters per command counting each field at its longest localization); a command that
breaks one throws instead of being sent. `validateCommand` and `getCommandSize` are exported for scripts.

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
[`@discordjs/builders`]: https://www.npmjs.com/package/@discordjs/builders
[`@discordjs/rest`]: https://www.npmjs.com/package/@discordjs/rest
[`@sapphire/pieces`]: https://www.npmjs.com/package/@sapphire/pieces
[`@sapphire/result`]: https://www.npmjs.com/package/@sapphire/result
