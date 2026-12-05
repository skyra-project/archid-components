// The variables are cached at module level, so each test imports a fresh copy of the module.
async function importVariables() {
	vi.resetModules();
	return import('../src/lib/variables.js');
}

beforeEach(() => {
	vi.stubEnv('TWITCH_EVENT_SUB_SECRET', 'env-secret');
	vi.stubEnv('TWITCH_EVENT_SUB_CALLBACK', 'https://env.example.com/callback');
});

afterEach(() => vi.unstubAllEnvs());

describe('EventSub variables', () => {
	test.each([
		['the environment only', {}, 'env-secret', 'https://env.example.com/callback'],
		['setVariables with the secret', { eventSubSecret: 'set-secret' }, 'set-secret', 'https://env.example.com/callback'],
		[
			'setVariables with the callback',
			{ eventSubCallback: 'https://set.example.com/callback' },
			'env-secret',
			'https://set.example.com/callback'
		],
		[
			'setVariables with both',
			{ eventSubSecret: 'set-secret', eventSubCallback: 'https://set.example.com/callback' },
			'set-secret',
			'https://set.example.com/callback'
		]
	])('GIVEN %s THEN each getter returns its own value', async (_, variables, secret, callback) => {
		const { getEventSubCallback, getEventSubSecret, setVariables } = await importVariables();
		setVariables(variables);

		// Both orders, as each getter used to cache its value in the other's variable:
		expect(getEventSubSecret()).toBe(secret);
		expect(getEventSubCallback()).toBe(callback);
		expect(getEventSubSecret()).toBe(secret);
	});

	test('GIVEN the callback is read first THEN the secret is still the secret', async () => {
		const { getEventSubCallback, getEventSubSecret } = await importVariables();
		expect(getEventSubCallback()).toBe('https://env.example.com/callback');
		expect(getEventSubSecret()).toBe('env-secret');
	});

	test('GIVEN neither is set THEN the required getters throw', async () => {
		vi.stubEnv('TWITCH_EVENT_SUB_SECRET', undefined);
		vi.stubEnv('TWITCH_EVENT_SUB_CALLBACK', undefined);
		const { areTwitchEventSubCredentialsSet, getRequiredEventSubSecret } = await importVariables();

		expect(areTwitchEventSubCredentialsSet()).toBe(false);
		expect(() => getRequiredEventSubSecret()).toThrowError(/TWITCH_EVENT_SUB_SECRET/);
	});
});
