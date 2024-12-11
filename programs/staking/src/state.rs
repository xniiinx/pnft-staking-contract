use anchor_lang::prelude::*;

use crate::*;

#[account]
pub struct GlobalPool {
    pub admin: Pubkey,
    pub total_staked_count: u64,
    pub extra: u128,
}

impl Default for GlobalPool {
    #[inline]
    fn default() -> GlobalPool {
        GlobalPool {
            admin: Pubkey::default(),
            total_staked_count: 0,
            extra: 0,
        }
    }
}

impl GlobalPool {
    pub const DATA_SIZE: usize = 8 + std::mem::size_of::<GlobalPool>();
}

#[account]
pub struct UserPool {
    pub user: Pubkey,
    pub deposit_count: u64,
    pub extra: u128,
}

impl UserPool {
    pub const DATA_SIZE: usize = 8 + std::mem::size_of::<UserPool>();
}

#[account]
pub struct NftDeposit {
    pub mint: Pubkey,
    pub owner: Pubkey,
    pub staked_time: i64,
    pub last_claimed: i64,
    pub seed: u64,   // offline timestamp used as PDA seed
    pub extra: u128, // tbh for extra setting
}

impl NftDeposit {
    pub const DATA_SIZE: usize = 8 + std::mem::size_of::<NftDeposit>();

    pub fn get_reward(&mut self, now: i64) -> u64 {
        let reward = (now - self.last_claimed) / DAY;
        if reward > 0 {
            self.last_claimed = now;
        }
        reward as u64
    }
}
