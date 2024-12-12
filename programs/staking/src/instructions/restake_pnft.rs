use anchor_spl::{
    associated_token::AssociatedToken,
    token::{self, Mint, Token, TokenAccount, Transfer},
};

use crate::*;

#[derive(Accounts)]
#[instruction(seed: u64)]
pub struct RestakePNFT<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    pub user: SystemAccount<'info>,

    #[account(
        mut,
        seeds = [GLOBAL_AUTHORITY_SEED.as_ref()],
        bump,
    )]
    pub global_pool: Account<'info, GlobalPool>,

    #[account(
        address = REWARD_TOKEN_MINT @ StakingError::InvalidRewardMint
    )]
    pub reward_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = reward_mint,
        associated_token::authority = global_pool,
    )]
    pub reward_vault: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = reward_mint,
        associated_token::authority = user,
    )]
    pub user_reward_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [USER_POOL_SEED.as_ref(), user.key().as_ref()],
        bump
    )]
    pub user_pool: Account<'info, UserPool>,

    pub token_mint: Box<Account<'info, Mint>>,

    #[account(
        mut,
        seeds = [NFT_DEPOSIT_SEED.as_ref(), token_mint.key().as_ref(), seed.to_le_bytes().as_ref()],
        bump,
    )]
    pub deposit_state: Account<'info, NftDeposit>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn restake_pnft_handler(ctx: Context<RestakePNFT>, _seed: u64, staking_period: u8) -> Result<()> {
    let global_pool = &mut ctx.accounts.global_pool;
    let user_pool = &mut ctx.accounts.user_pool;
    let deposit_state = &mut ctx.accounts.deposit_state;

    // Check payer is admin or owner
    if !ctx.accounts.payer.key().eq(&ctx.accounts.user.key()) {
        require!(
            global_pool.admin.eq(&ctx.accounts.payer.key()),
            StakingError::InvalidAdmin
        );
    }

    // Check user pool owner matched with passed user
    require!(
        user_pool.user.eq(&ctx.accounts.user.key()),
        StakingError::InvalidOwner
    );
    require!(
        deposit_state.owner.eq(&ctx.accounts.user.key()),
        StakingError::InvalidOwner
    );
    require!(
        deposit_state.mint.eq(&ctx.accounts.token_mint.key()),
        StakingError::InvalidNFTAddress
    );
    
    // Validate staking period
    let staking_duration: i64 = match staking_period {
        1 => DAY * 30, // 1 month
        2 => DAY * 60, // 2 months
        3 => DAY * 90, // 3 months
        _ => return Err(StakingError::InvalidStakingPeriod.into())
    };

    let seeds = &[GLOBAL_AUTHORITY_SEED.as_bytes(), &[ctx.bumps.global_pool]];
    let delegate_seeds = &[&seeds[..]];

    let timestamp = Clock::get()?.unix_timestamp;
    let reward = deposit_state.get_reward(timestamp);
    msg!("{} reward generated", reward);

    if ctx.accounts.reward_vault.amount < reward {
        return Err(StakingError::InsufficientRewardBalance.into());
    }

    let cpi_accounts = Transfer {
        from: ctx.accounts.reward_vault.to_account_info(),
        to: ctx.accounts.user_reward_account.to_account_info(),
        authority: global_pool.to_account_info(),
    };
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            cpi_accounts,
            delegate_seeds,
        ),
        reward,
    )?;

    // Reinitialize nft deposit
    deposit_state.staked_time = timestamp;
    deposit_state.last_claimed = timestamp;
    deposit_state.staking_period = staking_duration;

    user_pool.historical_reward += reward;
    user_pool.last_claimed_time = timestamp;

    Ok(())
}
