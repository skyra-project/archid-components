// The variables and the bearer token are cached at module level, so each test imports a fresh copy of the module.
async function importTwitch() {
	vi.resetModules();
	return import('../src/lib/twitch.js');
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
	fetchMock.mockReset();
	vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

describe('getRequest', () => {
	test('GIVEN no client credentials THEN it rejects', async () => {
		vi.stubEnv('TWITCH_CLIENT_ID', undefined);
		vi.stubEnv('TWITCH_CLIENT_SECRET', undefined);
		const { getRequest } = await importTwitch();

		await expect(getRequest('users')).rejects.toThrow('TWITCH_CLIENT_ID');
		expect(fetchMock).not.toHaveBeenCalled();
	});

	describe('GIVEN client credentials', () => {
		beforeEach(() => {
			vi.stubEnv('TWITCH_CLIENT_ID', 'client-id');
			vi.stubEnv('TWITCH_CLIENT_SECRET', 'client-secret');
			fetchMock.mockResolvedValueOnce(Response.json({ access_token: 'token', expires_in: 3600, token_type: 'bearer' }));
		});

		test('THEN it resolves to Ok with the parsed body', async () => {
			fetchMock.mockResolvedValueOnce(Response.json({ data: [{ id: '1' }] }));
			const { getRequest } = await importTwitch();

			const result = await getRequest<{ data: { id: string }[] }>('users?id=1');

			expect(result.unwrap()).toEqual({ data: [{ id: '1' }] });
			expect(fetchMock).toHaveBeenLastCalledWith('https://api.twitch.tv/helix/users?id=1', {
				headers: expect.objectContaining({ Authorization: 'Bearer token', 'Client-ID': 'client-id' })
			});
		});

		test('GIVEN an HTTP error THEN it resolves to Err', async () => {
			fetchMock.mockResolvedValueOnce(new Response('Not Found', { status: 404 }));
			const { getRequest } = await importTwitch();
			// Imported after the module reset, so it is the same class that safe-fetch returns:
			const { HttpError } = await import('@skyra/safe-fetch');

			const error = (await getRequest('users')).unwrapErr();

			expect(error).toBeInstanceOf(HttpError);
			expect((error as InstanceType<typeof HttpError>).code).toBe(404);
		});
	});
});
