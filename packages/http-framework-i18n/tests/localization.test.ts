import { ApplicationCommandOptionType, ApplicationCommandType, Locale, type LocaleString } from 'discord-api-types/v10';
import { fileURLToPath } from 'node:url';
import type { LocalizationMap } from 'discord-api-types/v10';
import {
	applyLocalizedBuilder,
	createSelectMenuChoiceName,
	getLocalizations,
	getDefaultLocale,
	getLocalizedData,
	getSupportedLanguageName,
	getT,
	init,
	load,
	localize,
	localizeChoice,
	localizeCommand,
	localizeDescription,
	localizeName,
	type LocaleKey,
	type LocalePrefixKey
} from '../src/index.js';

beforeAll(async () => {
	await load(fileURLToPath(new URL('fixtures/locales', import.meta.url)));
	// The default namespace of tests/fixtures/i18next.d.ts:
	await init({ defaultNS: 'commands/automod' });
});

describe('getLocalizations', () => {
	test('GIVEN a translated key THEN returns the locales that differ from en-US, without en-US', () => {
		expect(getLocalizations('commands/automod:optionsRuleName')).toEqual({ 'es-ES': 'regla', de: 'regel' });
	});

	test('GIVEN a translation equal to en-US THEN skips it', () => {
		expect(getLocalizations('commands/automod:ruleShowDescription')).toEqual({});
	});

	test('GIVEN an empty translation THEN skips it', () => {
		expect(getLocalizations('commands/automod:description')).toEqual({ 'es-ES': 'Configura la moderación automática' });
	});

	test('GIVEN a locale that only falls back (es-419 → es-ES) THEN skips it', () => {
		expect(getLocalizations('commands/automod:ruleName')).not.toHaveProperty('es-419');
	});

	test('GIVEN a key missing in en-US THEN throws', () => {
		expect(() => getLocalizations('commands/automod:missing' as LocaleKey)).toThrowError(
			new ReferenceError('Missing en-US key "commands/automod:missing"')
		);
	});
});

describe('helpers', () => {
	test('GIVEN localizeName and localizeDescription THEN build the JSON fields', () => {
		expect(localizeName('commands/automod:ruleName')).toEqual({ name: 'rule', name_localizations: { 'es-ES': 'regla' } });
		expect(localizeDescription('commands/automod:ruleDescription')).toEqual({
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
		expect(localizeChoice('commands/automod:optionsRuleChoicesCapitals', 'capitals')).toEqual({
			name: 'Capitals',
			name_localizations: { 'es-ES': 'Mayúsculas', de: 'Großbuchstaben' },
			value: 'capitals'
		});
	});
});

describe('localizeCommand', () => {
	test('GIVEN two choices whose values read the same key THEN throws', () => {
		const data = {
			name: 'automod',
			options: [{ name: 'rule', type: ApplicationCommandOptionType.String, choices: ['new-lines', 'new_lines'] }]
		};

		expect(() => localizeCommand(data, 'commands/automod')).toThrowError(
			new RangeError('The choices "new-lines" and "new_lines" of rule both read "commands/automod:optionsRuleChoicesNewLines"')
		);
	});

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
		const builder = applyLocalizedBuilder(new FakeBuilder(), 'commands/automod:optionsRuleName', 'commands/automod:description');
		expect(builder.nameLocalizations).toEqual({ 'es-ES': 'regla', de: 'regel' });
		// de's description is "":
		expect(builder.descriptionLocalizations).toEqual({ 'es-ES': 'Configura la moderación automática' });
	});

	test('GIVEN getLocalizedData with a key missing in en-US THEN throws', () => {
		expect(() => getLocalizedData('commands/automod:missing' as LocaleKey)).toThrowError(
			new ReferenceError('Missing en-US key "commands/automod:missing"')
		);
	});

	test('GIVEN getLocalizedData with a translation equal to en-US THEN skips it', () => {
		expect(getLocalizedData('commands/automod:ruleShowDescription')).toEqual({ value: 'Show a rule', localizations: {} });
	});

	test('GIVEN createSelectMenuChoiceName THEN filters the name localizations', () => {
		expect(createSelectMenuChoiceName('commands/automod:optionsRuleChoicesCapitals', { value: 'capitals' })).toEqual({
			value: 'capitals',
			name: 'Capitals',
			name_localizations: { 'es-ES': 'Mayúsculas', de: 'Großbuchstaben' }
		});
		expect(createSelectMenuChoiceName('commands/automod:optionsRuleChoicesNewLines').name_localizations).toEqual({});
	});
});

// tests/fixtures/i18next.d.ts, generated by @skyra/i18next-type-generator, types the keys (checked by `yarn typecheck`):
describe('default locale', () => {
	afterEach(() => vi.unstubAllEnvs());

	test('GIVEN no HFX_DEFAULT_LOCALE THEN it is en-US', () => {
		vi.stubEnv('HFX_DEFAULT_LOCALE', '');
		expect(getDefaultLocale()).toBe('en-US');
	});

	test('GIVEN HFX_DEFAULT_LOCALE THEN the base value and the fallback come from it', () => {
		vi.stubEnv('HFX_DEFAULT_LOCALE', 'es-ES');
		expect(getDefaultLocale()).toBe('es-ES');

		// es-ES is the base value now, so en-US is one more localization:
		expect(getLocalizedData('commands/automod:optionsRuleName')).toEqual({
			value: 'regla',
			localizations: { 'en-US': 'rule', de: 'regel' }
		});
		expect(getSupportedLanguageName({ locale: Locale.French, guild_locale: undefined, guild_id: undefined })).toBe('es-ES');
	});

	test('GIVEN HFX_DEFAULT_LOCALE with a key it lacks THEN throws naming it', () => {
		vi.stubEnv('HFX_DEFAULT_LOCALE', 'es-ES');
		expect(() => getLocalizations('commands/automod:name')).toThrowError(new ReferenceError('Missing es-ES key "commands/automod:name"'));
	});

	test('GIVEN HFX_DEFAULT_LOCALE THEN localizeCommand localizes written names into it too', () => {
		vi.stubEnv('HFX_DEFAULT_LOCALE', 'es-ES');
		const data = {
			name: 'auto-mod',
			options: [
				{
					name: 'rule',
					type: ApplicationCommandOptionType.SubcommandGroup,
					options: [{ name: 'show', type: ApplicationCommandOptionType.Subcommand }]
				}
			]
		};

		const result = localizeCommand(data, 'commands/automod');
		// es-ES has no `name` key, en-US's differs from the written name:
		expect(result.name_localizations).toEqual({ 'en-US': 'automod' });
		// The written name is English, so the default locale gets its own:
		expect(result.options?.[0].name_localizations).toEqual({ 'es-ES': 'regla' });
	});

	test('GIVEN HFX_DEFAULT_LOCALE that was not loaded THEN init warns', async () => {
		const warning = vi.spyOn(process, 'emitWarning').mockImplementation(() => {});
		vi.stubEnv('HFX_DEFAULT_LOCALE', 'fr');
		try {
			await init({ defaultNS: 'commands/automod' });
			expect(warning).toHaveBeenCalledWith('Missing default locale', expect.objectContaining({ code: 'MISSING_DEFAULT_LOCALE' }));
		} finally {
			warning.mockRestore();
			vi.unstubAllEnvs();
			await init({ defaultNS: 'commands/automod' });
		}
	});

	test('GIVEN an HFX_DEFAULT_LOCALE Discord does not support THEN throws', () => {
		vi.stubEnv('HFX_DEFAULT_LOCALE', 'xx-XX');
		expect(() => getDefaultLocale()).toThrowError(new TypeError('HFX_DEFAULT_LOCALE must be a locale Discord supports, received "xx-XX"'));
	});
});

describe('types', () => {
	test('GIVEN generated resource types THEN t returns the value and requires the interpolation arguments', () => {
		const t = getT('en-US');
		expectTypeOf(t('commands/automod:ruleName')).toEqualTypeOf<'rule'>();
		expectTypeOf(t.lng).toEqualTypeOf<LocaleString>();
		expect(t.lng).toBe('en-US');
		expect(t('commands/automod:ruleName')).toBe('rule');
		expect(t('commands/automod:ruleShowContent', { rule: 'capitals' })).toBe('The rule capitals is enabled');

		// @ts-expect-error The value interpolates `rule`
		t('commands/automod:ruleShowContent');
		// @ts-expect-error The key does not exist
		t('commands/automod:missing');
	});

	test('GIVEN generated resource types THEN the helpers take the keys', () => {
		expectTypeOf<'commands/automod:ruleName'>().toExtend<LocaleKey>();
		expectTypeOf<'commands/automod:missing'>().not.toExtend<LocaleKey>();
		// The helpers take no interpolation arguments:
		expectTypeOf<'commands/automod:ruleShowContent'>().not.toExtend<LocaleKey>();

		// Roots with both a `Name` and a `Description` key:
		expectTypeOf<LocalePrefixKey>().toEqualTypeOf<
			'commands/automod:rule' | 'commands/automod:ruleShow' | 'commands/automod:optionsRule' | 'rule' | 'ruleShow' | 'optionsRule'
		>();

		// @ts-expect-error `optionsRuleChoicesCapitalsDescription` does not exist
		expect(() => localize('commands/automod:optionsRuleChoicesCapitals')).toThrowError(ReferenceError);
		// @ts-expect-error The namespace does not exist
		expect(() => localizeCommand({ name: 'missing' }, 'commands/missing')).toThrowError(ReferenceError);
	});
});
