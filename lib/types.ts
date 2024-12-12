import * as anchor from '@coral-xyz/anchor';
import { PublicKey } from '@solana/web3.js';

export interface GlobalPool {
  admin: PublicKey;
  totalStakedCount: anchor.BN;
  extra: anchor.BN;
}

export interface UserPool {
  user: PublicKey;
  depositCount: anchor.BN;
  historicalReward: anchor.BN;
  lastClaimedTime: anchor.BN;
}

export interface NftDeposit {
  mint: PublicKey;
  owner: PublicKey;
  stakedTime: anchor.BN;
  lastClaimed: anchor.BN;
  seed: anchor.BN;
  stakingPeriod: anchor.BN;
  extra: anchor.BN;
}

export const NFT_DEPOSIT_SIZE = 112;
