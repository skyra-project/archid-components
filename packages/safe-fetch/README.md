# `@skyra/safe-fetch`

A fetch wrapper on top of Rust's Result, powered by
[`@sapphire/result`](https://www.npmjs.com/package/@sapphire/result).

## Features

- Use native `fetch` with an `AsyncResult`: a successful request returns the response, while network failures and non-OK
  HTTP statuses take the `Err` path.
- Inspect a non-OK response through `HttpError`, including its status, URL, and body text. Read `jsonBody` when the
  server returns structured error details.
- Set a deadline in milliseconds with `safeTimedFetch`, and distinguish timeouts and cancellations from HTTP errors with
  `isAbortError`.
- Chain `Json<T>`, `Text`, `Blob`, `ArrayBuffer`, or `FormData` into a result pipeline without awaiting each step.

## Usage

```typescript
import { Json, safeFetch } from '@skyra/safe-fetch';

// Every function returns an `AsyncResult`, so the steps chain without awaiting each one:
const name = await Json<{ name: string }>(safeFetch('https://api.example.org'))
	.map((data) => data.name)
	.unwrapOr('unknown');

console.log(name);
```
