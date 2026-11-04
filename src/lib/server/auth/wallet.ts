import bs58 from 'bs58';
import nacl from 'tweetnacl';

import { base64UrlDecode, encoder } from './crypto';

export function isValidWallet(wallet: string): boolean {
	try {
		return bs58.decode(wallet).length === 32;
	} catch {
		return false;
	}
}

export function verifyWalletSignature(
	wallet: string,
	message: string,
	signatureBase64: string
): boolean {
	try {
		if (!isValidWallet(wallet)) return false;
		const signature = base64UrlDecode(signatureBase64);
		if (signature.length !== nacl.sign.signatureLength) return false;
		return nacl.sign.detached.verify(encoder.encode(message), signature, bs58.decode(wallet));
	} catch {
		return false;
	}
}

export function buildLoginMessage(
	wallet: string,
	nonce: string,
	host: string,
	issuedAt: number,
	expiresAt: number
): string {
	return [
		'ROLL INU - SIGN IN',
		'',
		`Wallet: ${wallet}`,
		`Domain: ${host}`,
		`Nonce: ${nonce}`,
		`Issued At: ${new Date(issuedAt * 1000).toISOString()}`,
		`Expires At: ${new Date(expiresAt * 1000).toISOString()}`,
		'',
		'Signing proves you own this wallet. It will not create a transaction or cost any fees.'
	].join('\n');
}
