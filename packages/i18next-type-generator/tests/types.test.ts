import { createInstance } from 'i18next';

// tests/fixtures/i18next.d.ts, generated from tests/fixtures/en-US with `common` as the default namespace, types these
// calls (checked by `yarn typecheck`):
describe('generated declaration', () => {
	test('GIVEN the generated declaration THEN i18next types the keys, values and interpolation arguments', async () => {
		const i18next = createInstance();
		await i18next.init({
			lng: 'en-US',
			defaultNS: 'common',
			resources: {
				'en-US': {
					'commands/shared': { infoName: 'info', infoDescription: 'Shows information about the bot.' },
					common: { greet: 'Hello, {{name}}!', nested: { deep: 'Deep' } }
				}
			}
		});

		expectTypeOf(i18next.t('commands/shared:infoName')).toEqualTypeOf<'info'>();
		expect(i18next.t('commands/shared:infoName')).toBe('info');
		expectTypeOf(i18next.t('nested.deep')).toEqualTypeOf<'Deep'>();
		expect(i18next.t('nested.deep')).toBe('Deep');
		expect(i18next.t('common:greet', { name: 'Skyra' })).toBe('Hello, Skyra!');

		// @ts-expect-error The key does not exist
		i18next.t('common:missing');
		// @ts-expect-error The key is not in the default namespace
		i18next.t('infoName');
		// @ts-expect-error The value interpolates `name`
		i18next.t('common:greet');
	});
});
