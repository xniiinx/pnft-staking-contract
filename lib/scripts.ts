import * as anchor from '@coral-xyz/anchor';
import {
  PublicKey,
  Connection,
  SystemProgram,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  SYSVAR_RENT_PUBKEY,
  Transaction,
} from '@solana/web3.js';
import { Wallet } from '@coral-xyz/anchor';

import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { PROGRAM_ID as TOKEN_AUTH_RULES_ID } from '@metaplex-foundation/mpl-token-auth-rules';

import {
  METAPLEX,
  MPL_DEFAULT_RULE_SET,
  findTokenRecordPda,
  getAssociatedTokenAccount,
  getMasterEdition,
  getMetadata,
} from './util';
import {
  GLOBAL_AUTHORITY_SEED,
  NFT_DEPOSIT_SEED,
  REWARD_MINT,
  USER_POOL_SEED,
} from './constant';
import { NFT_DEPOSIT_SIZE, NftDeposit } from './types';

export const createInitializeTx = async (
  admin: PublicKey,
  program: anchor.Program
) => {
  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );
  console.log('globalPool: ', globalPool.toBase58());
  const rewardVault = await getAssociatedTokenAccount(globalPool, REWARD_MINT);
  console.log('rewardVault: ', rewardVault.toBase58());

  const tx = await program.methods
    .initialize()
    .accounts({
      admin,
      globalPool,
      rewardMint: REWARD_MINT,
      rewardVault,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      rent: SYSVAR_RENT_PUBKEY,
    })
    .transaction();

  return tx;
};

/**
 * Change admin of the program as old admin
 */
export const changeAdminTx = async (
  admin: PublicKey,
  newAdminAddr: PublicKey,
  program: anchor.Program
) => {
  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );

  const tx = await program.methods
    .transferAdmin(newAdminAddr)
    .accounts({
      admin,
      globalPool,
    })
    .transaction();

  return tx;
};

/**
 * Initialize UserPool PDA
 */
export const createInitUserTx = async (
  userAddress: PublicKey,
  program: anchor.Program
) => {
  const [userPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(USER_POOL_SEED), userAddress.toBytes()],
    program.programId
  );

  const tx = await program.methods
    .initUser()
    .accounts({
      user: userAddress,
      userPool,
      systemProgram: SystemProgram.programId,
      rent: SYSVAR_RENT_PUBKEY,
    })
    .transaction();

  return tx;
};

export const createLockPnftTx = async (
  wallet: Wallet,
  nftMint: PublicKey,
  stakingPeriod: number, // 1, 2, 3 (months)
  program: anchor.Program,
  connection: Connection
) => {
  const userAddress = wallet.publicKey;

  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );

  const [userPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(USER_POOL_SEED), userAddress.toBytes()],
    program.programId
  );

  const nftEdition = await getMasterEdition(nftMint);

  let tokenAccount = await getAssociatedTokenAccount(userAddress, nftMint);

  const mintMetadata = await getMetadata(nftMint);

  const tokenMintRecord = findTokenRecordPda(nftMint, tokenAccount);

  const tx = new Transaction();

  let poolAccount = await connection.getAccountInfo(userPool);
  if (poolAccount === null || poolAccount.data === null) {
    const tx_initUserPool = await createInitUserTx(userAddress, program);
    tx.add(tx_initUserPool);
  }

  const tsSeed = Date.now();
  const depositState = await findNftDepositKey(
    nftMint,
    tsSeed,
    program.programId
  );

  const txId = await program.methods
    .lockPnft(new anchor.BN(tsSeed), stakingPeriod)
    .accounts({
      user: userAddress,
      globalPool,
      userPool: userPool,
      tokenMint: nftMint,
      depositState,
      tokenAccount,
      tokenMintEdition: nftEdition,
      tokenMintRecord,
      mintMetadata,
      authRules: MPL_DEFAULT_RULE_SET,
      sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY,
      tokenProgram: TOKEN_PROGRAM_ID,
      tokenMetadataProgram: METAPLEX,
      authRulesProgram: TOKEN_AUTH_RULES_ID,
      systemProgram: SystemProgram.programId,
    })
    .transaction();

  tx.add(txId);

  tx.feePayer = userAddress;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  const txData = await wallet.signTransaction(tx);

  return txData.serialize({ requireAllSignatures: false });
};

export const createUnlockPnftTx = async (
  wallet: Wallet, // Owner or admin
  nftMint: PublicKey,
  program: anchor.Program,
  connection: Connection,
  user?: PublicKey,
  stakedSeed?: number // Seed finding may take long time
) => {
  const userAddress = user ? user : wallet.publicKey;

  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );

  const rewardVault = await getAssociatedTokenAccount(globalPool, REWARD_MINT);
  const userRewardAccount = await getAssociatedTokenAccount(
    userAddress,
    REWARD_MINT
  );

  const [userPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(USER_POOL_SEED), userAddress.toBytes()],
    program.programId
  );

  const nftEdition = await getMasterEdition(nftMint);

  let tokenAccount = await getAssociatedTokenAccount(userAddress, nftMint);

  const mintMetadata = await getMetadata(nftMint);

  const tokenMintRecord = findTokenRecordPda(nftMint, tokenAccount);
  const seed = stakedSeed
    ? stakedSeed
    : await findSeedFromMint(nftMint, userAddress, program);

  if (!seed) {
    throw 'could not find staked pda seed';
  }

  const depositState = await findNftDepositKey(
    nftMint,
    seed,
    program.programId
  );

  const tx = new Transaction();

  const txId = await program.methods
    .unlockPnft(new anchor.BN(seed))
    .accounts({
      payer: wallet.publicKey,
      user: userAddress,
      globalPool,
      rewardMint: REWARD_MINT,
      rewardVault,
      userRewardAccount,
      userPool: userPool,
      tokenMint: nftMint,
      depositState,
      tokenAccount,
      tokenMintEdition: nftEdition,
      tokenMintRecord,
      mintMetadata,
      authRules: MPL_DEFAULT_RULE_SET,
      sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      tokenMetadataProgram: METAPLEX,
      authRulesProgram: TOKEN_AUTH_RULES_ID,
      systemProgram: SystemProgram.programId,
    })
    .transaction();

  tx.add(txId);

  tx.feePayer = wallet.publicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  const txData = await wallet.signTransaction(tx);

  return txData.serialize({ requireAllSignatures: false });
};

export const createClaimRewardTx = async (
  wallet: Wallet, // Owner or admin
  nftMint: PublicKey,
  program: anchor.Program,
  connection: Connection,
  stakedSeed?: number // Seed finding may take long time
) => {
  const userAddress = wallet.publicKey;

  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );

  const rewardVault = await getAssociatedTokenAccount(globalPool, REWARD_MINT);
  const userRewardAccount = await getAssociatedTokenAccount(
    userAddress,
    REWARD_MINT
  );

  const [userPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(USER_POOL_SEED), userAddress.toBytes()],
    program.programId
  );

  const seed = stakedSeed
    ? stakedSeed
    : await findSeedFromMint(nftMint, userAddress, program);

  if (!seed) {
    throw 'could not find staked pda seed';
  }

  const depositState = await findNftDepositKey(
    nftMint,
    seed,
    program.programId
  );

  const tx = new Transaction();

  const txId = await program.methods
    .claimReward(new anchor.BN(seed))
    .accounts({
      payer: wallet.publicKey,
      user: userAddress,
      globalPool,
      rewardMint: REWARD_MINT,
      rewardVault,
      userRewardAccount,
      userPool: userPool,
      tokenMint: nftMint,
      depositState,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .transaction();

  tx.add(txId);

  tx.feePayer = wallet.publicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  const txData = await wallet.signTransaction(tx);

  return txData.serialize({ requireAllSignatures: false });
};

export const createRestakePnftTx = async (
  wallet: Wallet, // Owner or admin
  nftMint: PublicKey,
  stakingPeriod: number, // 1, 2, 3 (months)
  program: anchor.Program,
  connection: Connection,
  stakedSeed?: number // Seed finding may take long time
) => {
  const userAddress = wallet.publicKey;

  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );

  const rewardVault = await getAssociatedTokenAccount(globalPool, REWARD_MINT);
  const userRewardAccount = await getAssociatedTokenAccount(
    userAddress,
    REWARD_MINT
  );

  const [userPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(USER_POOL_SEED), userAddress.toBytes()],
    program.programId
  );

  const seed = stakedSeed
    ? stakedSeed
    : await findSeedFromMint(nftMint, userAddress, program);

  if (!seed) {
    throw 'could not find staked pda seed';
  }

  const depositState = await findNftDepositKey(
    nftMint,
    seed,
    program.programId
  );

  const tx = new Transaction();

  const txId = await program.methods
    .restakePnft(new anchor.BN(seed), stakingPeriod)
    .accounts({
      payer: wallet.publicKey,
      user: userAddress,
      globalPool,
      rewardMint: REWARD_MINT,
      rewardVault,
      userRewardAccount,
      userPool: userPool,
      tokenMint: nftMint,
      depositState,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .transaction();

  tx.add(txId);

  tx.feePayer = wallet.publicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  const txData = await wallet.signTransaction(tx);

  return txData.serialize({ requireAllSignatures: false });
};

/**
 * Fetch global pool PDA data
 */
export const getGlobalState = async (program: anchor.Program) => {
  const [globalPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(GLOBAL_AUTHORITY_SEED)],
    program.programId
  );
  let globalPoolData;
  try {
    globalPoolData = await program.account.globalPool.fetch(globalPool);
  } catch (e) {
    console.error(e);
    globalPoolData = null;
  }

  return {
    key: globalPool,
    data: globalPoolData,
  };
};

/**
 * Fetch user pool PDA data
 */
export const getUserState = async (
  user: PublicKey,
  program: anchor.Program
) => {
  const [userPool] = PublicKey.findProgramAddressSync(
    [Buffer.from(USER_POOL_SEED), user.toBytes()],
    program.programId
  );
  let userPoolData;
  try {
    userPoolData = await program.account.userPool.fetch(userPool);
  } catch (e) {
    console.error(e);
    userPoolData = null;
  }

  return {
    key: userPool,
    data: userPoolData,
  };
};

/**
 * Fetch nft deposit state PDA data
 */

export const findNftDepositKey = (
  mint: PublicKey,
  seed: number,
  programId: PublicKey
) => {
  const [nftDeposit] = PublicKey.findProgramAddressSync(
    [
      Buffer.from(NFT_DEPOSIT_SEED),
      mint.toBytes(),
      new anchor.BN(seed).toArrayLike(Buffer, 'le', 8),
    ],
    programId
  );
  return nftDeposit;
};
export const getNftDepositState = async (
  mint: PublicKey,
  seed: number,
  program: anchor.Program
) => {
  const nftDeposit = findNftDepositKey(mint, seed, program.programId);
  const nftDepositData = await program.account.nftDeposit.fetch(nftDeposit);

  return {
    key: nftDeposit,
    data: nftDepositData as unknown as NftDeposit,
  };
};
export const getNftDepositData = async (
  pda: PublicKey,
  program: anchor.Program
) => {
  const nftDepositData = await program.account.nftDeposit.fetch(pda);

  return nftDepositData as unknown as NftDeposit;
};
export const findAllDeposits = async (
  { owner, mint }: { owner?: PublicKey; mint?: PublicKey },
  program: anchor.Program
) => {
  let filters: anchor.web3.GetProgramAccountsFilter[] = [
    {
      dataSize: NFT_DEPOSIT_SIZE,
    },
  ];

  if (mint) {
    filters.push({
      memcmp: { offset: 8, bytes: mint.toBase58() },
    });
  }

  if (owner) {
    filters.push({
      memcmp: { offset: 40, bytes: owner.toBase58() },
    });
  }

  const poolAccs = await program.provider.connection.getProgramAccounts(
    program.programId,
    { filters, encoding: 'base64' }
  );

  return poolAccs.map((poolAcc) => {
    let data: any = program.coder.accounts.decode<NftDeposit>(
      'nftDeposit',
      poolAcc.account.data
    );
    data.mint = data.mint.toBase58();
    data.owner = data.owner.toBase58();
    data.stakedTime = data.stakedTime.toNumber();
    data.lastClaimed = data.lastClaimed.toNumber();
    data.seed = data.seed.toNumber();
    data.stakingPeriod = data.stakingPeriod.toNumber();
    return {
      key: poolAcc.pubkey.toBase58(),
      data,
    };
  });
};
export const findSeedFromMint = async (
  mint: PublicKey,
  owner: PublicKey,
  program: anchor.Program
) => {
  const deposits = await findAllDeposits({ owner, mint }, program);
  if (deposits.length !== 1) return undefined;
  return deposits[0].data.seed;
};
