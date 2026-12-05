import { Client } from '../../../../src/index.js';
import { handleError } from '../../../../src/lib/interactions/utils/util.js';
import { makeResponse } from '../../../shared.js';

describe('handleError', () => {
	// `handleError` emits `error`, which throws without a listener:
	const makeClient = (httpReplyOnError?: boolean) => new Client({ clientId: '1', httpReplyOnError }).on('error', () => {});

	beforeEach(() => {
		makeClient();
	});

	test('GIVEN a response not replied to THEN answers 500', () => {
		const response = makeResponse();
		const end = vi.spyOn(response, 'end');

		handleError(response, new Error('failed'));

		expect(response.statusCode).toBe(500);
		expect(end).toHaveBeenCalledOnce();
	});

	test('GIVEN a response ended but not yet closed THEN leaves it alone', () => {
		const response = makeResponse();
		response.statusCode = 200;
		response.end('{}');
		expect(response.closed).toBe(false);
		const end = vi.spyOn(response, 'end');

		handleError(response, new Error('failed after replying'));

		expect(response.statusCode).toBe(200);
		expect(end).not.toHaveBeenCalled();
	});

	test('GIVEN a reply still streaming THEN leaves the response alone', () => {
		const response = makeResponse();
		const end = vi.spyOn(response, 'end');

		handleError(response, new Error('failed while replying'), true);

		expect(response.statusCode).not.toBe(500);
		expect(end).not.toHaveBeenCalled();
	});

	test('GIVEN httpReplyOnError is false THEN leaves the response alone', () => {
		const response = makeResponse();
		const end = vi.spyOn(response, 'end');
		makeClient(false);

		handleError(response, new Error('failed'));

		expect(end).not.toHaveBeenCalled();
	});
});
