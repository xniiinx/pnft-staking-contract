use anchor_lang::prelude::Pubkey;
use solana_program::pubkey;

pub const GLOBAL_AUTHORITY_SEED: &str = "global-authority";
pub const USER_POOL_SEED: &str = "user-pool";
pub const NFT_DEPOSIT_SEED: &str = "nft-deposit";

pub const COLLECTION_ADDRESS: &str = "2ybyMgoBNrwkXf5JpUrcK1nipqogJiXfBdpvzcuh5sne";

pub const REWARD_TOKEN_MINT: Pubkey = pubkey!("29tmHctWRkTnkrKmRhKtUbMS3NxLzhGtpeDs2b9PXkDR");

pub const DAY: i64 = 60; // 60 * 60 * 24
