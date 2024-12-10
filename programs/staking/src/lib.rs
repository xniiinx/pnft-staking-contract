use anchor_lang::{prelude::*, AnchorDeserialize};

pub mod constant;
pub mod error;
pub mod instructions;
pub mod state;
use constant::*;
use error::*;
use instructions::*;
use state::*;

declare_id!("AEaHDXCFHvynWyLipni6trS4DcCbiq6EjevjsHrAPHxu");

#[program]
pub mod staking {
    use super::*;

    /**
     * Initialize global pool
     * super admin sets to the caller of this instruction
     */
    pub fn initialize(mut ctx: Context<Initialize>) -> Result<()> {
        Initialize::process_instruction(&mut ctx)
    }

    //  Admin can config reward env
    pub fn transfer_admin(mut ctx: Context<TransferAdmin>, new_admin: Pubkey) -> Result<()> {
        TransferAdmin::process_instruction(&mut ctx, new_admin)
    }

    //  Initialize user pool
    pub fn init_user(mut ctx: Context<InitUser>) -> Result<()> {
        InitUser::process_instruction(&mut ctx)
    }

    /**
     * User can lock pNFTs from specific collection
     */
    pub fn lock_pnft(ctx: Context<LockPNFT>, seed: u64) -> Result<()> {
        lock_pnft::lock_pnft_handler(ctx, seed)
    }

    /**
     * User can unlock pNFTs when they want
     */
    pub fn unlock_pnft(ctx: Context<UnlockPNFT>, seed: u64) -> Result<()> {
        unlock_pnft::unlock_pnft_handler(ctx, seed)
    }

    /**
     * User can claim generated reward when they want
     */
    pub fn claim_reward(ctx: Context<ClaimReward>, seed: u64) -> Result<()> {
        claim_reward::claim_reward_handler(ctx, seed)
    }
}
