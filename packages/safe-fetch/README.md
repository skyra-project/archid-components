# `@skyra/safe-fetch`

A fetch wrapper on top of Rust's Result, powered by
[`@sapphire/result`](https://www.npmjs.com/package/@sapphire/result).

## Features

- Powered by the native `fetch` function
- Failed requests and non-OK responses come back as `Err` values instead of throwing
- `HttpError` keeps the response and its body, and parses the body as JSON on demand
- `safeTimedFetch` aborts the request after a timeout
- `Text`, `Json`, `Blob`, `ArrayBuffer` and `FormData` read the response body
- ESM only

## Usage

```typescript
import { Json, safeFetch } from '@skyra/safe-fetch';

// Every function returns an `AsyncResult`, so the steps chain without awaiting each one:
const name = await Json<{ name: string }>(safeFetch('https://api.example.org'))
	.map((data) => data.name)
	.unwrapOr('unknown');

console.log(name);
```
