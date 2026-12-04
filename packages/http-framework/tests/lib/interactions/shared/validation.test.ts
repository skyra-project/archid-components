import type { REST } from '@discordjs/rest';
import {
	ApplicationCommandOptionType,
	ApplicationCommandType,
	type RESTPostAPIChatInputApplicationCommandsJSONBody,
	type RESTPostAPIContextMenuApplicationCommandsJSONBody
} from 'discord-api-types/v10';
import { ApplicationCommandRegistry, getCommandSize, validateCommand, validateCommands } from '../../../../src/index.js';

const ping: RESTPostAPIChatInputApplicationCommandsJSONBody = {
	type: ApplicationCommandType.ChatInput,
	name: 'ping',
	description: 'Pong',
	description_localizations: { 'es-ES': 'Responde con pong' },
	options: [
		{
			type: ApplicationCommandOptionType.String,
			name: 'mode',
			name_localizations: { 'es-ES': 'modo' },
			description: 'Speed',
			description_localizations: { 'es-ES': 'Velocidad' },
			choices: [{ name: 'Fast', name_localizations: { 'es-ES': 'Rápido' }, value: 'fast' }]
		}
	]
};

describe('getCommandSize', () => {
	test('GIVEN a localized command THEN counts each field at its longest version', () => {
		// 4 (ping) + 17 (Responde con pong) + 4 (mode/modo) + 9 (Velocidad) + 6 (Rápido) + 4 (fast)
		expect(getCommandSize(ping)).toBe(44);
	});

	test('GIVEN non-BMP characters THEN counts code points', () => {
		expect(getCommandSize({ name: 'a', description: '😀😀' })).toBe(3);
	});
});

describe('validateCommand', () => {
	test('GIVEN a valid command THEN returns no problems', () => {
		expect(validateCommand(ping)).toEqual([]);
	});

	test('GIVEN an uppercase or spaced name THEN reports it', () => {
		expect(validateCommand({ ...ping, name: 'Ping' })).toEqual([`Ping: name "Ping" must be 1-32 lowercase letters, numbers, - _ or '`]);
		expect(validateCommand({ ...ping, name_localizations: { de: 'pi ng' } })).toEqual([
			`ping: name (de) "pi ng" must be 1-32 lowercase letters, numbers, - _ or '`
		]);
	});

	test('GIVEN an empty or long description THEN reports it', () => {
		expect(validateCommand({ ...ping, description: '' })).toEqual(['ping: description must be 1-100 characters']);
		expect(validateCommand({ ...ping, description_localizations: { de: 'x'.repeat(101) } })).toEqual([
			'ping: description (de) must be 1-100 characters'
		]);
	});

	test('GIVEN too many options or choices THEN reports them', () => {
		const choices = Array.from({ length: 26 }, (_, index) => ({ name: `c${index}`, value: `c${index}` }));
		const options = Array.from({ length: 26 }, (_, index) => ({
			type: ApplicationCommandOptionType.Boolean as const,
			name: `o${index}`,
			description: 'Option'
		}));

		expect(validateCommand({ ...ping, options })).toEqual(['ping: 26 options, over the limit of 25']);
		expect(validateCommand({ ...ping, options: [{ ...ping.options![0], choices } as never] })).toEqual([
			'ping <mode>: 26 choices, over the limit of 25'
		]);
	});

	test('GIVEN a long choice value THEN reports it', () => {
		const option = { ...ping.options![0], choices: [{ name: 'Fast', value: 'x'.repeat(101) }] } as never;
		expect(validateCommand({ ...ping, options: [option] })).toEqual([`ping <mode>: choice value "${'x'.repeat(101)}" is over 100 characters`]);
	});

	test('GIVEN a command over 8000 characters THEN reports its size', () => {
		const choices = Array.from({ length: 25 }, (_, index) => ({ name: `${index}`.padEnd(100, 'n'), value: `${index}`.padEnd(100, 'v') }));
		const options = Array.from({ length: 2 }, (_, index) => ({
			type: ApplicationCommandOptionType.String as const,
			name: `o${index}`,
			description: 'Option',
			choices
		}));

		expect(validateCommand({ ...ping, options })).toEqual([`ping: ${getCommandSize({ ...ping, options })} characters, over the limit of 8000`]);
	});

	test('GIVEN a context menu command THEN allows spaces and capitals, but no description', () => {
		const command: RESTPostAPIContextMenuApplicationCommandsJSONBody = { type: ApplicationCommandType.Message, name: 'Report Message' };
		expect(validateCommand(command)).toEqual([]);
		expect(validateCommand({ ...command, description: 'x' } as never)).toEqual(['Report Message: context menu commands have no description']);
	});
});

describe('validateCommands', () => {
	test('GIVEN duplicate names of one type THEN reports them', () => {
		expect(validateCommands([ping, ping])).toEqual(['ping: registered twice as ChatInput']);
	});

	test('GIVEN 16 user commands THEN reports the count', () => {
		const commands = Array.from({ length: 16 }, (_, index) => ({ type: ApplicationCommandType.User as const, name: `User ${index}` }));
		expect(validateCommands(commands)).toEqual(['16 User commands, over the limit of 15']);
	});
});

describe('ApplicationCommandRegistry', () => {
	test('GIVEN an invalid command THEN throws before the PUT', async () => {
		const put = vi.fn();
		const registry = new ApplicationCommandRegistry();
		registry.setup({ clientId: '1', rest: { put } as unknown as REST });
		vi.spyOn(registry, 'toJSON').mockReturnValue([{ ...ping, name: 'Ping' }]);

		await expect(registry.pushAllCommandsInGuild('2')).rejects.toThrowError(
			`Invalid application commands for guild 2 registration:\n- Ping: name "Ping" must be 1-32 lowercase letters, numbers, - _ or '`
		);
		expect(put).not.toHaveBeenCalled();
	});
});
