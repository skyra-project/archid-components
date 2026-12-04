import { timingSafeEqual } from 'node:crypto';

const HexPattern = /^[\da-f]+$/i;

/**
 * Compares a digest against a hex signature in constant time.
 *
 * @param digest The expected digest.
 * @param signature The hex signature to verify.
 * @returns `false` for a signature that is not hex or has a different length, without throwing.
 * @internal
 */
export function isSignatureEqual(digest: Buffer, signature: string): boolean {
	if (typeof signature !== 'string' || signature.length !== digest.length * 2 || !HexPattern.test(signature)) return false;
	return timingSafeEqual(digest, Buffer.from(signature, 'hex'));
}
