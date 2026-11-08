import { createKeyPairFromPrivateKeyBytes, getAddressFromPublicKey } from '@solana/kit';
import bs58 from 'bs58';

// Solana secret keys are the 32-byte seed followed by the 32-byte public key.
const seed = crypto.getRandomValues(new Uint8Array(32));
const keyPair = await createKeyPairFromPrivateKeyBytes(seed, true);
const address = await getAddressFromPublicKey(keyPair.publicKey);
const publicKey = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
const secret = new Uint8Array([...seed, ...publicKey]);

console.log(`TREASURY_ADDRESS=${address}`);
console.log(`TREASURY_PRIVATE_KEY=${bs58.encode(secret)}`);
console.log(`ADMIN_WALLET=${address}`);
console.log('');
console.log('Fund this address on the selected cluster before enabling live play.');
