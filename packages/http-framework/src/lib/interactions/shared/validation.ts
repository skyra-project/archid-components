import {
	ApplicationCommandOptionType,
	ApplicationCommandType,
	type APIApplicationCommandOption,
	type LocalizationMap,
	type RESTPutAPIApplicationCommandsJSONBody
} from 'discord-api-types/v10';

type CommandBody = RESTPutAPIApplicationCommandsJSONBody[number];

/**
 * Discord's limits on application commands.
 *
 * @since 3.0.0
 * @see {@link https://discord.com/developers/docs/interactions/application-commands}
 */
export const ApplicationCommandLimits = {
	/** Characters in a command's names, descriptions, choice names and choice values, each counted at its longest localization. */
	TotalSize: 8000,
	NameLength: 32,
	DescriptionLength: 100,
	Options: 25,
	Choices: 25,
	ChoiceNameLength: 100,
	ChoiceValueLength: 100,
	ChatInputCommands: 100,
	UserCommands: 15,
	MessageCommands: 15
} as const;

const ChatInputNamePattern = /^[-_'\p{L}\p{N}\p{sc=Deva}\p{sc=Thai}]{1,32}$/u;

// Code points, as P14's size formula: an emoji made of several code points counts as several characters.
// oxlint-disable-next-line typescript/no-misused-spread
const length = (text: string) => [...text].length;

function longest(value: string, localizations: LocalizationMap | null | undefined) {
	let max = length(value);
	for (const text of Object.values(localizations ?? {})) {
		if (text) max = Math.max(max, length(text));
	}

	return max;
}

interface SizedNode {
	name: string;
	name_localizations?: LocalizationMap | null;
	description?: string;
	description_localizations?: LocalizationMap | null;
	options?: readonly APIApplicationCommandOption[];
	choices?: readonly { name: string; name_localizations?: LocalizationMap | null; value: string | number }[];
}

/**
 * Computes a command's size as Discord counts it: every name, description, choice name and choice value, each at
 * the longest of its default and its localizations, in characters (code points).
 *
 * @since 3.0.0
 * @param command The command, option or choice tree.
 * @returns The size, at most {@linkcode ApplicationCommandLimits.TotalSize} for Discord to accept it.
 */
export function getCommandSize(command: SizedNode): number {
	let size = longest(command.name, command.name_localizations) + longest(command.description ?? '', command.description_localizations);
	for (const choice of command.choices ?? []) size += longest(choice.name, choice.name_localizations) + length(String(choice.value));
	for (const option of command.options ?? []) size += getCommandSize(option as SizedNode);
	return size;
}

/**
 * Checks a command against Discord's limits.
 *
 * @since 3.0.0
 * @param command The command to check.
 * @returns The problems found, empty if Discord's limits are met.
 */
export function validateCommand(command: CommandBody): string[] {
	const problems: string[] = [];
	const type = command.type ?? ApplicationCommandType.ChatInput;

	if (type === ApplicationCommandType.ChatInput) {
		validateNode(command as SizedNode, command.name, problems);
		const size = getCommandSize(command as SizedNode);
		if (size > ApplicationCommandLimits.TotalSize) {
			problems.push(`${command.name}: ${size} characters, over the limit of ${ApplicationCommandLimits.TotalSize}`);
		}
	} else {
		for (const [locale, name] of entries(command.name, command.name_localizations)) {
			if (length(name) < 1 || length(name) > ApplicationCommandLimits.NameLength) {
				problems.push(`${command.name}: name${locale} must be 1-${ApplicationCommandLimits.NameLength} characters`);
			}
		}

		if ('description' in command && command.description) problems.push(`${command.name}: context menu commands have no description`);
	}

	return problems;
}

/**
 * Checks a set of commands registered together (one PUT): each command, the count per type, and duplicate names.
 *
 * @since 3.0.0
 * @param commands The commands to check.
 * @returns The problems found, empty if Discord's limits are met.
 */
export function validateCommands(commands: readonly CommandBody[]): string[] {
	const problems = commands.flatMap((command) => validateCommand(command));
	const limits = {
		[ApplicationCommandType.ChatInput]: ApplicationCommandLimits.ChatInputCommands,
		[ApplicationCommandType.User]: ApplicationCommandLimits.UserCommands,
		[ApplicationCommandType.Message]: ApplicationCommandLimits.MessageCommands
	} as Record<ApplicationCommandType, number | undefined>;

	const seen = new Map<ApplicationCommandType, Set<string>>();
	for (const command of commands) {
		const type = command.type ?? ApplicationCommandType.ChatInput;
		const names = seen.get(type) ?? seen.set(type, new Set()).get(type)!;
		if (names.has(command.name)) problems.push(`${command.name}: registered twice as ${ApplicationCommandType[type]}`);
		names.add(command.name);
	}

	for (const [type, names] of seen) {
		const limit = limits[type];
		if (limit !== undefined && names.size > limit) {
			problems.push(`${names.size} ${ApplicationCommandType[type]} commands, over the limit of ${limit}`);
		}
	}

	return problems;
}

function* entries(value: string, localizations: LocalizationMap | null | undefined): Generator<[locale: string, text: string]> {
	yield ['', value];
	for (const [locale, text] of Object.entries(localizations ?? {})) {
		if (text) yield [` (${locale})`, text];
	}
}

function validateNode(node: SizedNode, path: string, problems: string[]) {
	for (const [locale, name] of entries(node.name, node.name_localizations)) {
		if (!ChatInputNamePattern.test(name) || name !== name.toLowerCase()) {
			problems.push(`${path}: name${locale} "${name}" must be 1-${ApplicationCommandLimits.NameLength} lowercase letters, numbers, - _ or '`);
		}
	}

	for (const [locale, description] of entries(node.description ?? '', node.description_localizations)) {
		if (length(description) < 1 || length(description) > ApplicationCommandLimits.DescriptionLength) {
			problems.push(`${path}: description${locale} must be 1-${ApplicationCommandLimits.DescriptionLength} characters`);
		}
	}

	const options = node.options ?? [];
	if (options.length > ApplicationCommandLimits.Options) {
		problems.push(`${path}: ${options.length} options, over the limit of ${ApplicationCommandLimits.Options}`);
	}

	const choices = node.choices ?? [];
	if (choices.length > ApplicationCommandLimits.Choices) {
		problems.push(`${path}: ${choices.length} choices, over the limit of ${ApplicationCommandLimits.Choices}`);
	}

	for (const choice of choices) {
		for (const [locale, name] of entries(choice.name, choice.name_localizations)) {
			if (length(name) < 1 || length(name) > ApplicationCommandLimits.ChoiceNameLength) {
				problems.push(`${path}: choice name${locale} "${name}" must be 1-${ApplicationCommandLimits.ChoiceNameLength} characters`);
			}
		}

		if (typeof choice.value === 'string' && length(choice.value) > ApplicationCommandLimits.ChoiceValueLength) {
			problems.push(`${path}: choice value "${choice.value}" is over ${ApplicationCommandLimits.ChoiceValueLength} characters`);
		}
	}

	for (const option of options) {
		const nested = option.type === ApplicationCommandOptionType.Subcommand || option.type === ApplicationCommandOptionType.SubcommandGroup;
		validateNode(option as SizedNode, `${path} ${nested ? option.name : `<${option.name}>`}`, problems);
	}
}
