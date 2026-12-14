#![no_std]

use core::cmp::min;
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Env};

// Roughly 30 days at 5-second ledgers. This is a storage TTL, not an unlock time.
// TTL is measured in ledgers and the actual duration varies with the network.
const TARGET_TTL: u32 = 518_400;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultRecord {
    pub depositor: Address,
    pub beneficiary: Address,
    pub token: Address,
    pub nonce: u64,
    /// Amount in the token's smallest units (not a decimal string).
    pub amount: i128,
    /// Unix seconds, compared against the ledger timestamp.
    pub unlock_timestamp: u64,
    pub withdrawn: bool,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    // A nonce belongs to a depositor: another depositor cannot occupy its slot.
    Vault(Address, u64),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    InvalidAmount = 1,
    InvalidUnlockTime = 2,
    AlreadyExists = 3,
    NotFound = 4,
    Locked = 5,
    AlreadyWithdrawn = 6,
    InvalidTtl = 7,
}

#[contract]
pub struct VaultContract;

fn read_vault(env: &Env, key: &DataKey) -> Result<VaultRecord, VaultError> {
    env.storage().persistent().get(key).ok_or(VaultError::NotFound)
}

fn extend(env: &Env, key: &DataKey) -> Result<(), VaultError> {
    // Stay within the network's currently configured maximum, rather than
    // assuming that all networks allow the same maximum TTL.
    let target = min(TARGET_TTL, env.storage().max_ttl());
    if target < 2 {
        return Err(VaultError::InvalidTtl);
    }
    let threshold = target / 2;
    env.storage().persistent().extend_ttl(key, threshold, target);
    env.storage().instance().extend_ttl(threshold, target);
    Ok(())
}

#[contractimpl]
impl VaultContract {
    /// Deposit tokens into a new record identified by (depositor, nonce).
    /// The depositor must authorize this call and the token transfer.
    pub fn deposit_timelock(
        env: Env,
        depositor: Address,
        beneficiary: Address,
        token_address: Address,
        nonce: u64,
        amount: i128,
        unlock_timestamp: u64,
    ) -> Result<VaultRecord, VaultError> {
        depositor.require_auth();
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }
        if unlock_timestamp <= env.ledger().timestamp() {
            return Err(VaultError::InvalidUnlockTime);
        }
        let key = DataKey::Vault(depositor.clone(), nonce);
        if env.storage().persistent().has(&key) {
            return Err(VaultError::AlreadyExists);
        }

        let record = VaultRecord {
            depositor: depositor.clone(),
            beneficiary,
            token: token_address.clone(),
            nonce,
            amount,
            unlock_timestamp,
            withdrawn: false,
        };
        // State and token transfer are part of the same atomic invocation.
        env.storage().persistent().set(&key, &record);
        extend(&env, &key)?;
        token::Client::new(&env, &token_address).transfer(
            &depositor,
            &env.current_contract_address(),
            &amount,
        );
        #[allow(deprecated)]
        env.events().publish((symbol_short!("deposit"), depositor, nonce), record.clone());
        Ok(record)
    }

    /// Only the recorded beneficiary can authorize withdrawal, at or after unlock.
    pub fn withdraw(env: Env, depositor: Address, nonce: u64) -> Result<VaultRecord, VaultError> {
        let key = DataKey::Vault(depositor.clone(), nonce);
        let mut record = read_vault(&env, &key)?;
        record.beneficiary.require_auth();
        if record.withdrawn {
            return Err(VaultError::AlreadyWithdrawn);
        }
        if env.ledger().timestamp() < record.unlock_timestamp {
            return Err(VaultError::Locked);
        }

        // Mark before the external transfer. A failed invocation rolls back both.
        record.withdrawn = true;
        env.storage().persistent().set(&key, &record);
        extend(&env, &key)?;
        token::Client::new(&env, &record.token).transfer(
            &env.current_contract_address(),
            &record.beneficiary,
            &record.amount,
        );
        #[allow(deprecated)]
        env.events().publish((symbol_short!("withdraw"), depositor, nonce), record.clone());
        Ok(record)
    }

    /// A read does not extend TTL; a simulated query cannot pay for an extension.
    pub fn get_vault(env: Env, depositor: Address, nonce: u64) -> Result<VaultRecord, VaultError> {
        read_vault(&env, &DataKey::Vault(depositor, nonce))
    }

    /// Anyone may pay to extend a live record and the contract instance/code.
    /// Archived entries must first be restored through Soroban RPC/CLI.
    pub fn keep_alive(env: Env, depositor: Address, nonce: u64) -> Result<(), VaultError> {
        let key = DataKey::Vault(depositor, nonce);
        read_vault(&env, &key)?;
        extend(&env, &key)
    }
}

#[cfg(test)]
mod test;
