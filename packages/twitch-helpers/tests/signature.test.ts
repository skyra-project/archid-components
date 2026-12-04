import { createHmac, timingSafeEqual } from 'node:crypto';
import { isSignatureEqual } from '../src/lib/signature.js';

vi.mock('node:crypto', async (importOriginal) => {
	const actual = await importOriginal<typeof import('node:crypto')>();
	return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});

describe('isSignatureEqual', () => {
	const digest = createHmac('sha256', 'secret').update('data').digest();

	beforeEach(() => {
		vi.mocked(timingSafeEqual).mockClear();
	});

	test('GIVEN a hex signature of the right length THEN compares it with timingSafeEqual', () => {
		expect(isSignatureEqual(digest, digest.toString('hex'))).toBe(true);
		expect(isSignatureEqual(digest, '0'.repeat(64))).toBe(false);
		expect(timingSafeEqual).toHaveBeenCalledTimes(2);
	});

	test('GIVEN a signature of the wrong length THEN returns false before comparing', () => {
		expect(isSignatureEqual(digest, digest.toString('hex').slice(2))).toBe(false);
		expect(timingSafeEqual).not.toHaveBeenCalled();
	});
});
