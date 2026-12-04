# `@skyra/safe-fetch`

A fetch wrapper on top of Rust's Result, powered by [`@sapphire/result`](https://www.npmjs.com/package/@sapphire/result).

## Features

-   Powered by the native `fetch` function
-   CJS and ESM support

## Usage

```typescript
import { Json, safeFetch } from '@skyra/safe-fetch';

// Every function returns an `AsyncResult`, so the steps chain without awaiting each one:
const name = await Json<{ name: string }>(safeFetch('https://api.example.org'))
	.map((data) => data.name)
	.unwrapOr('unknown');

console.log(name);
```
