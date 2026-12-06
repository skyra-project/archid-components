# `@skyra/twitch-helpers`

Very basic Twitch helper functions for several ArchId bots to ensure we do not duplicate code.

## Features

- Look up Twitch users by ID or login and fetch a channel's current stream with its game's box art.
- Make authenticated Helix requests without managing app access tokens yourself; the helpers reuse a token until it
  expires.
- Create, list, and remove EventSub webhook subscriptions.
- Verify an incoming webhook's signature and timestamp before handling its challenge, notification, or revocation.
  Rejected messages include a reason you can act on.

## Usage

First of all, you should make sure to define the following environment variables for your process:

- `TWITCH_CLIENT_ID`: The Client ID of your Twitch application (generated at
  [Twitch Dev Console](https://dev.twitch.tv/console/apps/))
- `TWITCH_CLIENT_SECRET`: The Client Secret from your Twitch application (generated at
  [Twitch Dev Console](https://dev.twitch.tv/console/apps/))
- `TWITCH_EVENT_SUB_CALLBACK`: A public HTTP callback URL that can be used for the
  [Twitch EventSub](https://dev.twitch.tv/docs/eventsub)
- `TWITCH_EVENT_SUB_SECRET`: A unique secret key that is sent to the EventSub system and returned by Twitch then used to
  validate whether a request is from Twitch or not.

After this, you can use the functions exported from this package to interact with the Twitch API.

### EventSub webhooks

`verifyEventSubMessage` checks an EventSub request the way Twitch requires: the headers are present, the timestamp is no
older than 10 minutes, and the signature matches the raw body (compared in constant time). It then returns the parsed
message, or the reason it was rejected:

```typescript
import { TwitchEventSubMessageType, verifyEventSubMessage } from '@skyra/twitch-helpers';

const result = verifyEventSubMessage(request.headers, await request.readBodyText());
if (result.isErr()) return response.forbidden(result.unwrapErr().message);

const message = result.unwrap();
switch (message.type) {
	case TwitchEventSubMessageType.WebhookCallbackVerification:
		return response.text(message.challenge);
	case TwitchEventSubMessageType.Revocation:
		// message.subscription.status says why Twitch revoked it:
		return response.noContent();
	case TwitchEventSubMessageType.Notification:
		// Discard messages whose message.id was already handled, then handle message.event.
		return response.noContent();
}
```
