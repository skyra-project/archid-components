# `@skyra/shared-influx-pieces`

The shared influx pieces used in ArchId Network's HTTP-only bots.

## Features

- Track command runs by name and count commands, autocomplete requests, message components, and modal submissions by
  interaction type.
- Sync interaction totals alongside Discord's approximate guild count on a ten-minute timer. Points include the client
  ID and originating event so bots can share a bucket.
- Enable analytics from environment variables with the `/register` import, or supply your own `InfluxClient` through the
  framework container.

## Usage

You can either register after setting the environment parameters:

```typescript
process.env.INFLUX_URL = 'https://influxdb.skyra.pw';
process.env.INFLUX_TOKEN = 'my-secret-token';
process.env.INFLUX_ORG = 'Skyra-Project';
process.env.INFLUX_BUCKET = 'analytics';

import '@skyra/shared-influx-pieces/register';
```

Or register manually:

```typescript
import { container } from '@skyra/http-framework';
import { InfluxClient } from '@skyra/shared-influx-pieces';

container.influx = new InfluxClient({
	url: 'https://influxdb.skyra.pw',
	token: 'my-secret-token',
	org: 'Skyra-Project',
	writeBucket: 'analytics'
});
```

> [!IMPORTANT]
> In order to manual registering to work as intended, you must register the instance in `container.influx` as shown
> above.
