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
    pub historical_reward: u64,
    pub last_claimed_time: i64,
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
    pub seed: u64, // offline timestamp used as PDA seed
    pub staking_period: i64, // 1, 2, 3 months
    pub extra: u64, // tbh for extra setting
}

impl NftDeposit {
    pub const DATA_SIZE: usize = 8 + std::mem::size_of::<NftDeposit>();

    pub fn get_reward(&mut self, now: i64) -> u64 {
        let max_reward_time: i64 = self.staked_time + self.staking_period;
        if max_reward_time < self.last_claimed {
            return 0;
        }
        let mut reward_since: i64 = now;
        if max_reward_time < now {
            reward_since = max_reward_time;
        }

        let reward = (reward_since - self.last_claimed) / DAY;
        if reward > 0 {
            self.last_claimed = now;
        }
        reward as u64
    }
}
