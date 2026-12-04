import type { Client as GatewayClient } from '@discordjs/core';
import { GatewayDispatchEvents } from 'discord-api-types/v10';
import { Listener } from '../../src/index.js';

describe('Listener', () => {
	test('GIVEN a @discordjs/core client as emitter THEN it type-checks without a cast', () => {
		// Compile-time check (upgrade 7): both forms must be accepted by `Listener.Options['emitter']`.
		const options = (core: GatewayClient): Listener.Options[] => [
			{ emitter: core, event: GatewayDispatchEvents.Ready },
			{ emitter: 'core', event: GatewayDispatchEvents.Ready }
		];
		expect(options).toBeTypeOf('function');
	});
});
