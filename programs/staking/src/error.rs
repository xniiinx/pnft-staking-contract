use crate::*;

#[error_code]
pub enum StakingError {
    #[msg("Admin address dismatch")]
    InvalidAdmin,
    #[msg("Reward token mint incorrect")]
    InvalidRewardMint,
    #[msg("Reward vault balance insufficient")]
    InsufficientRewardBalance,
    #[msg("Metadata address is invalid")]
    InvalidMetadata,
    #[msg("Collection is invalid")]
    InvalidCollection,
    #[msg("Can not parse creators in metadata")]
    MetadataCreatorParseError,
    #[msg("Unable to withdraw before lock period ends")]
    UnableWithdraw,
    #[msg("NFT Owner key mismatch")]
    InvalidOwner,
    #[msg("No Matching NFT to withdraw")]
    InvalidNFTAddress,
    #[msg("Invalid staking period input")]
    InvalidStakingPeriod,
}
