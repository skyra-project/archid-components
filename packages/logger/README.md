# `@skyra/logger`

A lightweight logger system with level support.

## Features

- Set a minimum severity across six levels, from `trace` to `fatal`, to keep debug output out of production logs.
- Identify the source of each line by its UTC timestamp, level, and process ID, even in multiline messages.
- Use Node.js format strings such as `Hello, %s`, or pass an object directly to inspect its contents.
- Customize the label, color, and console method for each level. Colorette's functions are also available for styling
  message text.

## Usage

```typescript
import { Logger } from '@skyra/logger';

const logger = new Logger();

logger.info('Hello world');
// [2022/08/04-13:28:58] INFO (19284): Hello World

logger.info('Hello, %s', 'Skyra');
// [2022/08/04-13:29:46] INFO (19284): Hello, Skyra
```

For ease of use, `@skyra/logger` re-exports all the functions from
[`colorette`](https://www.npmjs.com/package/colorette).
