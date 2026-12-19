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
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum EscrowStatus {
    Pending,
    Released,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowRecord {
    pub buyer: Address,
    pub seller: Address,
    pub token: Address,
    pub id: u64,
    /// Amount in the token's smallest units.
    pub amount: i128,
    /// Unix seconds; buyer refund becomes available at or after this time.
    pub deadline: u64,
    pub status: EscrowStatus,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    // A nonce belongs to a depositor: another depositor cannot occupy its slot.
    Vault(Address, u64),
    // Escrow IDs are scoped to the buyer, independently from timelock nonces.
    Escrow(Address, u64),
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
    InvalidDeadline = 8,
    EscrowAlreadyExists = 9,
    EscrowNotFound = 10,
    EscrowFinalized = 11,
    RefundNotAvailable = 12,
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

    /// Create a token escrow. The buyer authorizes both this call and the
    /// transfer. The token must implement the Soroban SEP-41 token interface.
    /// Native XLM is not supported by this token-client based contract method.
    pub fn create_escrow(
        env: Env,
        buyer: Address,
        seller: Address,
        token_address: Address,
        id: u64,
        amount: i128,
        deadline: u64,
    ) -> Result<EscrowRecord, VaultError> {
        buyer.require_auth();
        if amount <= 0 { return Err(VaultError::InvalidAmount); }
        if deadline <= env.ledger().timestamp() { return Err(VaultError::InvalidDeadline); }
        let key = DataKey::Escrow(buyer.clone(), id);
        if env.storage().persistent().has(&key) { return Err(VaultError::EscrowAlreadyExists); }
        let record = EscrowRecord { buyer: buyer.clone(), seller, token: token_address.clone(), id, amount, deadline, status: EscrowStatus::Pending };
        env.storage().persistent().set(&key, &record);
        extend(&env, &key)?;
        token::Client::new(&env, &token_address).transfer(&buyer, &env.current_contract_address(), &amount);
        #[allow(deprecated)]
        env.events().publish((symbol_short!("escnew"), buyer, id), record.clone());
        Ok(record)
    }

    /// The buyer explicitly approves release to the seller. Release or refund is terminal; the first successful call wins.
    pub fn release_escrow(env: Env, buyer: Address, id: u64) -> Result<EscrowRecord, VaultError> {
        let key = DataKey::Escrow(buyer.clone(), id);
        let mut record: EscrowRecord = env.storage().persistent().get(&key).ok_or(VaultError::EscrowNotFound)?;
        record.buyer.require_auth();
        if record.status != EscrowStatus::Pending { return Err(VaultError::EscrowFinalized); }
        record.status = EscrowStatus::Released;
        env.storage().persistent().set(&key, &record);
        extend(&env, &key)?;
        token::Client::new(&env, &record.token).transfer(&env.current_contract_address(), &record.seller, &record.amount);
        #[allow(deprecated)]
        env.events().publish((symbol_short!("escrel"), buyer, id), record.clone());
        Ok(record)
    }

    /// The buyer can reclaim funds at or after the deadline if still pending.
    pub fn refund_escrow(env: Env, buyer: Address, id: u64) -> Result<EscrowRecord, VaultError> {
        let key = DataKey::Escrow(buyer.clone(), id);
        let mut record: EscrowRecord = env.storage().persistent().get(&key).ok_or(VaultError::EscrowNotFound)?;
        record.buyer.require_auth();
        if record.status != EscrowStatus::Pending { return Err(VaultError::EscrowFinalized); }
        if env.ledger().timestamp() < record.deadline { return Err(VaultError::RefundNotAvailable); }
        record.status = EscrowStatus::Refunded;
        env.storage().persistent().set(&key, &record);
        extend(&env, &key)?;
        token::Client::new(&env, &record.token).transfer(&env.current_contract_address(), &record.buyer, &record.amount);
        #[allow(deprecated)]
        env.events().publish((symbol_short!("escref"), buyer, id), record.clone());
        Ok(record)
    }

    /// A read does not extend TTL; a simulated query cannot pay for an extension.
    pub fn get_escrow(env: Env, buyer: Address, id: u64) -> Result<EscrowRecord, VaultError> {
        env.storage().persistent().get(&DataKey::Escrow(buyer, id)).ok_or(VaultError::EscrowNotFound)
    }

    /// Anyone may pay to extend the TTL of an escrow that is still pending.
    /// This does not change the deadline or authorize either terminal action.
    pub fn keep_alive_escrow(env: Env, buyer: Address, id: u64) -> Result<(), VaultError> {
        let key = DataKey::Escrow(buyer, id);
        let record: EscrowRecord = env.storage().persistent().get(&key).ok_or(VaultError::EscrowNotFound)?;
        if record.status != EscrowStatus::Pending { return Err(VaultError::EscrowFinalized); }
        extend(&env, &key)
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
