use crate::*;
use ::{
    anchor_spl::{
        associated_token::AssociatedToken,
        token::{self, Mint, Token, TokenAccount, Transfer }
    },
    mpl_token_metadata::instructions::{ RevokeStakingV1CpiBuilder, UnlockV1CpiBuilder },
};

#[derive(Accounts)]
#[instruction(seed: u64)]
pub struct UnlockPNFT<'info> {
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
        close = user,
    )]
    pub deposit_state: Account<'info, NftDeposit>,

    #[account(
        mut, 
        token::mint = token_mint, 
        token::authority = user,
    )]
    pub token_account: Box<Account<'info, TokenAccount>>,
    /// CHECK instruction will fail if wrong edition is supplied
    pub token_mint_edition: AccountInfo<'info>,
    /// CHECK instruction will fail if wrong record is supplied
    #[account(mut)]
    pub token_mint_record: AccountInfo<'info>,
    /// CHECK instruction will fail if wrong metadata is supplied
    #[account(mut)]
    mint_metadata: UncheckedAccount<'info>,
    /// CHECK instruction will fail if wrong rules are supplied
    pub auth_rules: UncheckedAccount<'info>,
    /// CHECK instruction will fail if wrong sysvar ixns are supplied
    pub sysvar_instructions: AccountInfo<'info>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    /// CHECK intstruction will fail if wrong program is supplied
    pub token_metadata_program: AccountInfo<'info>,
    /// CHECK intstruction will fail if wrong program is supplied
    pub auth_rules_program: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

pub fn unlock_pnft_handler(ctx: Context<UnlockPNFT>, _seed: u64) -> Result<()> {
    let global_pool = &mut ctx.accounts.global_pool;
    let user_pool = &mut ctx.accounts.user_pool;
    let deposit_state = &mut ctx.accounts.deposit_state;

    // Check payer is admin or owner
    if !ctx.accounts.payer.key().eq(&ctx.accounts.user.key()) {
        require!(global_pool.admin.eq(&ctx.accounts.payer.key()), StakingError::InvalidAdmin);
    }

    // Check user pool owner matched with passed user
    require!(user_pool.user.eq(&ctx.accounts.user.key()), StakingError::InvalidOwner);
    require!(deposit_state.owner.eq(&ctx.accounts.user.key()), StakingError::InvalidOwner);
    require!(
        deposit_state.mint.eq(&ctx.accounts.token_mint.key()),
        StakingError::InvalidNFTAddress
    );

    let timestamp = Clock::get()?.unix_timestamp;
    
    // Vaildate locking period
    require!(
        deposit_state.staked_time + deposit_state.staking_period <= timestamp,
        StakingError::UnableWithdraw
    );

    let seeds = &[GLOBAL_AUTHORITY_SEED.as_bytes(), &[ctx.bumps.global_pool]];
    let delegate_seeds = &[&seeds[..]];

    UnlockV1CpiBuilder::new(&ctx.accounts.token_metadata_program)
        .authority(&global_pool.to_account_info().clone())
        .token_owner(Some(&ctx.accounts.user))
        .token(&ctx.accounts.token_account.to_account_info())
        .mint(&ctx.accounts.token_mint.to_account_info())
        .metadata(&ctx.accounts.mint_metadata)
        .edition(Some(ctx.accounts.token_mint_edition.as_ref()))
        .token_record(Some(ctx.accounts.token_mint_record.as_ref()))
        .payer(&ctx.accounts.payer)
        .system_program(&ctx.accounts.system_program)
        .sysvar_instructions(&ctx.accounts.sysvar_instructions)
        .spl_token_program(Some(&ctx.accounts.token_program.to_account_info()))
        .authorization_rules_program(Some(ctx.accounts.auth_rules_program.as_ref()))
        .authorization_rules(Some(ctx.accounts.auth_rules.as_ref()))
        .invoke_signed(delegate_seeds)?;

    RevokeStakingV1CpiBuilder::new(&ctx.accounts.token_metadata_program)
        .delegate(&global_pool.to_account_info())
        .delegate_record(Some(ctx.accounts.token_mint_record.as_ref()))
        .metadata(&ctx.accounts.mint_metadata.to_account_info())
        .master_edition(Some(ctx.accounts.token_mint_edition.as_ref()))
        .token_record(Some(ctx.accounts.token_mint_record.as_ref()))
        .mint(&ctx.accounts.token_mint.to_account_info())
        .token(&ctx.accounts.token_account.to_account_info())
        // Admin should be update authority for force unlocking
        .authority(&ctx.accounts.payer)
        .payer(&ctx.accounts.payer)
        .system_program(&ctx.accounts.system_program)
        .sysvar_instructions(&ctx.accounts.sysvar_instructions)
        .spl_token_program(Some(&ctx.accounts.token_program.to_account_info()))
        .authorization_rules_program(Some(ctx.accounts.auth_rules_program.as_ref()))
        .authorization_rules(Some(ctx.accounts.auth_rules.as_ref()))
        .invoke()?;

    let reward = deposit_state.get_reward(timestamp);
    msg!("{} reward generated", reward);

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

    // Validate if the nft staking exist and remove it
    user_pool.deposit_count -= 1;
    user_pool.historical_reward += reward;
    user_pool.last_claimed_time = timestamp;

    global_pool.total_staked_count -= 1;

    Ok(())
}
