export enum TwitchHelixUserType {
	Staff = 'staff',
	Admin = 'admin',
	GlobalMod = 'global_mod',
	Normal = ''
}

export enum TwitchHelixBroadcasterType {
	Partner = 'partner',
	Affiliate = 'affiliate',
	Normal = ''
}

export enum TwitchEventSubTypes {
	StreamOnline = 'stream.online',
	StreamOffline = 'stream.offline'
}

/**
 * The value of the `Twitch-Eventsub-Message-Type` header.
 */
export enum TwitchEventSubMessageType {
	Notification = 'notification',
	WebhookCallbackVerification = 'webhook_callback_verification',
	Revocation = 'revocation'
}

/**
 * The status of a subscription Twitch revoked.
 */
export enum TwitchEventSubRevocationStatus {
	/** The user in the condition object revoked the authorization that let you get events on their behalf. */
	AuthorizationRevoked = 'authorization_revoked',
	/** The moderator in the condition object is no longer one of the broadcaster's moderators. */
	ModeratorRemoved = 'moderator_removed',
	/** The callback failed to respond in a timely manner too many times. */
	NotificationFailuresExceeded = 'notification_failures_exceeded',
	/** The user in the condition object is no longer a Twitch user. */
	UserRemoved = 'user_removed',
	/** The subscribed to subscription type and version is no longer supported. */
	VersionRemoved = 'version_removed'
}

/**
 * Why {@link verifyEventSubMessage} rejected a message.
 */
export enum TwitchEventSubVerificationErrorReason {
	/** A required header is missing, repeated, or holds an unknown message type. Answer with 400. */
	InvalidHeaders = 'invalid_headers',
	/** The timestamp cannot be parsed. Answer with 400. */
	InvalidTimestamp = 'invalid_timestamp',
	/** The timestamp is older than 10 minutes, so the message may be a replay. Answer with 403. */
	ExpiredTimestamp = 'expired_timestamp',
	/** The signature does not match the message. Answer with 403. */
	InvalidSignature = 'invalid_signature',
	/** The signed body is not JSON or does not match the message type. Answer with 400. */
	MalformedBody = 'malformed_body'
}
