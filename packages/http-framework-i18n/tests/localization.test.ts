import { ApplicationCommandOptionType, ApplicationCommandType } from 'discord-api-types/v10';
import { fileURLToPath } from 'node:url';
import type { LocalizationMap } from 'discord-api-types/v10';
import {
	applyLocalizedBuilder,
	createSelectMenuChoiceName,
	getLocalizations,
	getLocalizedData,
	getT,
	init,
	load,
	localize,
	localizeChoice,
	localizeCommand,
	localizeDescription,
	localizeName,
	T,
	type TypedT
} from '../src/index.js';

beforeAll(async () => {
	await load(fileURLToPath(new URL('fixtures/locales', import.meta.url)));
	await init();
});

describe('getLocalizations', () => {
	test('GIVEN a translated key THEN returns the locales that differ from en-US, without en-US', () => {
		expect(getLocalizations(T('commands/automod:optionsRuleName'))).toEqual({ 'es-ES': 'regla', de: 'regel' });
	});

	test('GIVEN a translation equal to en-US THEN skips it', () => {
		expect(getLocalizations(T('commands/automod:ruleShowDescription'))).toEqual({});
	});

	test('GIVEN an empty translation THEN skips it', () => {
		expect(getLocalizations(T('commands/automod:description'))).toEqual({ 'es-ES': 'Configura la moderación automática' });
	});

	test('GIVEN a locale that only falls back (es-419 → es-ES) THEN skips it', () => {
		expect(getLocalizations(T('commands/automod:ruleName'))).not.toHaveProperty('es-419');
	});

	test('GIVEN a key missing in en-US THEN throws', () => {
		expect(() => getLocalizations(T('commands/automod:missing'))).toThrowError(
			new ReferenceError('Missing en-US key "commands/automod:missing"')
		);
	});
});

describe('helpers', () => {
	test('GIVEN localizeName and localizeDescription THEN build the JSON fields', () => {
		expect(localizeName(T('commands/automod:ruleName'))).toEqual({ name: 'rule', name_localizations: { 'es-ES': 'regla' } });
		expect(localizeDescription(T('commands/automod:ruleDescription'))).toEqual({
			description: 'Manage the rules',
			description_localizations: { 'es-ES': 'Gestiona las reglas' }
		});
	});

	test('GIVEN localize with a root THEN reads ${root}Name and ${root}Description', () => {
		expect(localize('commands/automod:rule')).toEqual({
			name: 'rule',
			name_localizations: { 'es-ES': 'regla' },
			description: 'Manage the rules',
			description_localizations: { 'es-ES': 'Gestiona las reglas' }
		});
	});

	test('GIVEN localizeChoice THEN keeps the value', () => {
		expect(localizeChoice(T('commands/automod:optionsRuleChoicesCapitals'), 'capitals')).toEqual({
			name: 'Capitals',
			name_localizations: { 'es-ES': 'Mayúsculas', de: 'Großbuchstaben' },
			value: 'capitals'
		});
	});
});

describe('localizeCommand', () => {
	test('GIVEN command JSON with a group, a subcommand and choices THEN localizes every node', () => {
		const data = {
			name: 'automod',
			default_member_permissions: '32',
			options: [
				{
					name: 'rule',
					type: ApplicationCommandOptionType.SubcommandGroup,
					options: [
						{
							name: 'show',
							type: ApplicationCommandOptionType.Subcommand,
							options: [{ name: 'rule', type: ApplicationCommandOptionType.String, required: true, choices: ['capitals', 'new-lines'] }]
						}
					]
				}
			]
		};

		expect(localizeCommand(data, 'commands/automod')).toEqual({
			type: ApplicationCommandType.ChatInput,
			name: 'automod',
			name_localizations: {},
			description: 'Configure the automatic moderation',
			description_localizations: { 'es-ES': 'Configura la moderación automática' },
			default_member_permissions: '32',
			options: [
				{
					type: ApplicationCommandOptionType.SubcommandGroup,
					name: 'rule',
					name_localizations: { 'es-ES': 'regla' },
					description: 'Manage the rules',
					description_localizations: { 'es-ES': 'Gestiona las reglas' },
					options: [
						{
							type: ApplicationCommandOptionType.Subcommand,
							name: 'show',
							name_localizations: { 'es-ES': 'ver' },
							description: 'Show a rule',
							description_localizations: {},
							options: [
								{
									type: ApplicationCommandOptionType.String,
									name: 'rule',
									name_localizations: { 'es-ES': 'regla', de: 'regel' },
									description: 'The rule',
									description_localizations: { 'es-ES': 'La regla' },
									required: true,
									choices: [
										{ name: 'Capitals', name_localizations: { 'es-ES': 'Mayúsculas', de: 'Großbuchstaben' }, value: 'capitals' },
										{ name: 'New lines', name_localizations: {}, value: 'new-lines' }
									]
								}
							]
						}
					]
				}
			]
		});
		expect(JSON.stringify(localizeCommand(data, 'commands/automod'))).not.toContain('en-US');
	});

	test('GIVEN a key function THEN uses its keys', () => {
		const data = { name: 'automod', options: [{ name: 'rule', type: ApplicationCommandOptionType.SubcommandGroup }] };
		const command = localizeCommand(data, 'commands/automod', { key: (option) => `${option.name}Show` });
		expect(command.options![0]).toMatchObject({ name_localizations: { 'es-ES': 'ver' }, description: 'Show a rule' });
	});
});

class FakeBuilder {
	public name = '';
	public nameLocalizations: LocalizationMap = {};
	public description = '';
	public descriptionLocalizations: LocalizationMap = {};

	public setName(name: string) {
		this.name = name;
		return this;
	}

	public setNameLocalizations(localizations: LocalizationMap) {
		this.nameLocalizations = localizations;
		return this;
	}

	public setDescription(description: string) {
		this.description = description;
		return this;
	}

	public setDescriptionLocalizations(localizations: LocalizationMap) {
		this.descriptionLocalizations = localizations;
		return this;
	}
}

describe('builder helpers', () => {
	test('GIVEN applyLocalizedBuilder with a root THEN skips en-US and locales that fall back to it', () => {
		// es-419 is empty and de lacks both keys, so i18next would give them es-ES's or en-US's strings:
		expect(applyLocalizedBuilder(new FakeBuilder(), 'commands/automod:rule')).toEqual({
			name: 'rule',
			nameLocalizations: { 'es-ES': 'regla' },
			description: 'Manage the rules',
			descriptionLocalizations: { 'es-ES': 'Gestiona las reglas' }
		});
	});

	test('GIVEN applyLocalizedBuilder with two keys THEN skips empty strings', () => {
		const builder = applyLocalizedBuilder(new FakeBuilder(), T('commands/automod:optionsRuleName'), T('commands/automod:description'));
		expect(builder.nameLocalizations).toEqual({ 'es-ES': 'regla', de: 'regel' });
		// de's description is "":
		expect(builder.descriptionLocalizations).toEqual({ 'es-ES': 'Configura la moderación automática' });
	});

	test('GIVEN getLocalizedData with a translation equal to en-US THEN skips it', () => {
		expect(getLocalizedData(T('commands/automod:ruleShowDescription'))).toEqual({ value: 'Show a rule', localizations: {} });
	});

	test('GIVEN createSelectMenuChoiceName THEN filters the name localizations', () => {
		expect(createSelectMenuChoiceName(T('commands/automod:optionsRuleChoicesCapitals'), { value: 'capitals' })).toEqual({
			value: 'capitals',
			name: 'Capitals',
			name_localizations: { 'es-ES': 'Mayúsculas', de: 'Großbuchstaben' }
		});
		expect(createSelectMenuChoiceName(T('commands/automod:optionsRuleChoicesNewLines')).name_localizations).toEqual({});
	});
});

describe('TFunction', () => {
	test('GIVEN a typed key THEN t returns its type (i18next 27 augmentation)', () => {
		const t = getT('en-US');
		const typed: TypedT<string> = T<string>('commands/automod:ruleName');
		const value: string = t(typed);
		expect(value).toBe('rule');

		// @ts-expect-error A key typed as number does not return a string.
		const wrong: string = t(T<number>('commands/automod:ruleName'));
		expect(wrong).toBe('rule');
	});
});
