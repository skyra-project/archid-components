// eslint-disable-next-line spaced-comment
/// <reference lib="dom" />

import { AsyncResult, err, ok, type Result } from '@sapphire/result';
import { HttpError } from './HttpError';

export type Awaitable<T> = PromiseLike<T> | T;

export function safeFetch(input: RequestInfo | URL, init?: RequestInit): AsyncFetchResult<Response> {
	return AsyncResult.from(async (): Promise<FetchResult<Response>> => {
		try {
			const response = await fetch(input, init);
			if (response.ok) return ok(response);
			return err(new HttpError(response, await response.text()));
		} catch (error) {
			return err(error as AbortError);
		}
	});
}

export function safeTimedFetch(input: RequestInfo | URL, ms: number, init?: Omit<RequestInit, 'signal'>): AsyncFetchResult<Response> {
	return AsyncResult.from(async (): Promise<FetchResult<Response>> => {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), ms);
		try {
			return await safeFetch(input, { ...init, signal: controller.signal });
		} finally {
			clearTimeout(timer);
		}
	});
}

export function Text(result: Awaitable<FetchResult<Response>>): AsyncFetchResult<string> {
	return fromFetchResult(result).map((response) => response.text());
}

export function Json<T extends object>(result: Awaitable<FetchResult<Response>>): AsyncFetchResult<T> {
	return fromFetchResult(result).map((response) => response.json() as Promise<T>);
}

export function Blob(result: Awaitable<FetchResult<Response>>): AsyncFetchResult<Blob> {
	return fromFetchResult(result).map((response) => response.blob());
}

export function ArrayBuffer(result: Awaitable<FetchResult<Response>>): AsyncFetchResult<ArrayBuffer> {
	return fromFetchResult(result).map((response) => response.arrayBuffer());
}

export function FormData(result: Awaitable<FetchResult<Response>>): AsyncFetchResult<FormData> {
	return fromFetchResult(result).map((response) => response.formData());
}

function fromFetchResult(result: Awaitable<FetchResult<Response>>): AsyncFetchResult<Response> {
	return AsyncResult.from<Response, FetchError>(result);
}

export function isAbortError(error: Error): error is AbortError {
	return error.name === 'AbortError';
}

export type AbortError = Error & { name: 'AbortError' };
export type FetchError = HttpError | AbortError;
export type FetchResult<T> = Result<T, FetchError>;
export type AsyncFetchResult<T> = AsyncResult<T, FetchError>;
