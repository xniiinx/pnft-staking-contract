import { clusterApiUrl, Connection } from '@solana/web3.js';
import { bs58 } from '@coral-xyz/anchor/dist/cjs/utils/bytes';
import { BN } from '@coral-xyz/anchor';
import { PROGRAM_ID } from '../lib/constant';

// Example Stake Tx
// https://solana.fm/tx/55Ku6uSfzVWPnSGFS5XPjQgzEBfhVSgVuYDRLvqvBG1ZP57U2cKj5dJXz3QxDtN6S5WTQt9ZpdeAtWTotd2gXMJX?cluster=devnet-alpha

// Example Unstake Tx
// https://solana.fm/tx/67ARbukSj9BjYrDAvv2xVe7751G3mo5bMLMefoirsL6fmQADSvt1ycWbhxFjpAuFpGMAaV7abF753w16Yr4jaage?cluster=devnet-alpha

const solConnection = new Connection(clusterApiUrl('devnet'));
const stakingLog = 'Program logged: "Instruction: LockPnft"';
const unstakingLog = 'Program logged: "Instruction: UnlockPnft"';

const main = async () => {
  console.log('Hook function running...');
  solConnection.onLogs(PROGRAM_ID, async (logs, ctx) => {
    if (logs.err) return;
    const txHash = logs.signature;
    const txLogs = logs.logs;
    if (txLogs.includes(stakingLog)) {
      // const tx = await solConnection.getTransaction(
      // '5PrEB6BdBgZHbzM93XyquXSmBhpEL8avEmqsiYDJT2ZTzK7d31sevLeud8zek7LNevZVZLHhARak2HJEHgsoWZvU'
      // );
      const tx = await solConnection.getTransaction(txHash);
      const accs = tx.transaction.message.accountKeys;
      const ixs = tx.transaction.message.instructions;
      const stakeIx = ixs[ixs.length - 1]; // Last Ix is staking Ix
      const owner = accs[stakeIx.accounts[0]]; // account 0 is nft owner
      const mint = accs[stakeIx.accounts[4]]; // account 4 is nft mint
      const seed = new BN(
        bs58.decode(stakeIx.data).slice(8).reverse()
      ).toNumber();

      console.log(`${owner} staked nft - ${mint} seed: ${seed}`);
      // TODO: call DB API to update nft staking status
    } else if (txLogs.includes(unstakingLog)) {
      // const tx = await solConnection.getTransaction("67ARbukSj9BjYrDAvv2xVe7751G3mo5bMLMefoirsL6fmQADSvt1ycWbhxFjpAuFpGMAaV7abF753w16Yr4jaage");
      const tx = await solConnection.getTransaction(txHash);
      const accs = tx.transaction.message.accountKeys;
      const ixs = tx.transaction.message.instructions;
      const stakeIx = ixs[ixs.length - 1]; // Last Ix is unstaking Ix
      const owner = accs[stakeIx.accounts[1]]; // account 1 is nft owner
      const mint = accs[stakeIx.accounts[4]]; // account 4 is nft mint

      console.log(`${owner} unstaked nft - ${mint}`);
      // TODO: call DB API to update nft unstaking status
    }
  });
};

main();
