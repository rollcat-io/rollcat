import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

const keypair = Keypair.generate();

console.log(`TREASURY_ADDRESS=${keypair.publicKey.toBase58()}`);
console.log(`TREASURY_PRIVATE_KEY=${bs58.encode(keypair.secretKey)}`);
console.log(`ADMIN_WALLET=${keypair.publicKey.toBase58()}`);
console.log('');
console.log('Fund this address on the selected cluster before enabling live play.');
