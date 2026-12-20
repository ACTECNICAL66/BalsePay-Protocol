use super::*;
use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, AuthorizedFunction, Ledger},
    token, Address, Env, Symbol,
};

struct Fixture<'a> {
    env: Env,
    depositor: Address,
    beneficiary: Address,
    token: token::Client<'a>,
    contract: VaultContractClient<'a>,
}

impl<'a> Fixture<'a> {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().with_mut(|ledger| ledger.timestamp = 1_000);
        let admin = Address::generate(&env);
        let depositor = Address::generate(&env);
        let beneficiary = Address::generate(&env);
        let token_address = env.register_stellar_asset_contract_v2(admin).address();
        token::StellarAssetClient::new(&env, &token_address).mint(&depositor, &1_000);
        let token = token::Client::new(&env, &token_address);
        let contract_address = env.register(VaultContract, ());
        let contract = VaultContractClient::new(&env, &contract_address);
        Self { env, depositor, beneficiary, token, contract }
    }

    fn deposit(&self, nonce: u64, amount: i128, unlock: u64) -> VaultRecord {
        self.contract.deposit_timelock(
            &self.depositor, &self.beneficiary, &self.token.address, &nonce, &amount, &unlock,
        )
    }

    fn set_timestamp(&self, timestamp: u64) {
        self.env.ledger().with_mut(|ledger| ledger.timestamp = timestamp);
    }

    fn escrow(&self, id: u64, amount: i128, deadline: u64) -> EscrowRecord {
        self.contract.create_escrow(&self.depositor, &self.beneficiary, &self.token.address, &id, &amount, &deadline)
    }
}

#[test]
fn escrow_holds_tokens_until_buyer_approves_release() {
    let t = Fixture::new();
    let record = t.escrow(17, 250, 1_100);
    assert_eq!(record.buyer, t.depositor);
    assert_eq!(record.seller, t.beneficiary);
    assert_eq!(record.token, t.token.address);
    assert_eq!(record.id, 17);
    assert_eq!(record.amount, 250);
    assert_eq!(record.deadline, 1_100);
    assert_eq!(record.status, EscrowStatus::Pending);
    assert_eq!(t.token.balance(&t.depositor), 750);
    assert_eq!(t.token.balance(&t.contract.address), 250);
    assert_eq!(t.contract.get_escrow(&t.depositor, &17), record);
    let released = t.contract.release_escrow(&t.depositor, &17);
    assert_eq!(released.status, EscrowStatus::Released);
    assert_eq!(t.token.balance(&t.beneficiary), 250);
    assert_eq!(t.token.balance(&t.contract.address), 0);
    assert_eq!(t.contract.try_release_escrow(&t.depositor, &17), Err(Ok(VaultError::EscrowFinalized)));
}

#[test]
fn escrow_refund_is_buyer_only_by_auth_and_available_at_deadline() {
    let t = Fixture::new();
    t.escrow(18, 300, 1_100);
    t.set_timestamp(1_099);
    assert_eq!(t.contract.try_refund_escrow(&t.depositor, &18), Err(Ok(VaultError::RefundNotAvailable)));
    assert_eq!(t.token.balance(&t.contract.address), 300);
    t.set_timestamp(1_100);
    let refunded = t.contract.refund_escrow(&t.depositor, &18);
    assert_eq!(refunded.status, EscrowStatus::Refunded);
    assert_eq!(t.token.balance(&t.depositor), 1_000);
    assert_eq!(t.token.balance(&t.contract.address), 0);
    assert_eq!(t.contract.try_refund_escrow(&t.depositor, &18), Err(Ok(VaultError::EscrowFinalized)));
}

#[test]
fn escrow_rejects_invalid_values_and_duplicate_ids_and_rolls_back_transfer_failure() {
    let t = Fixture::new();
    assert_eq!(t.contract.try_create_escrow(&t.depositor, &t.beneficiary, &t.token.address, &19, &0, &1_100), Err(Ok(VaultError::InvalidAmount)));
    assert_eq!(t.contract.try_create_escrow(&t.depositor, &t.beneficiary, &t.token.address, &19, &10, &1_000), Err(Ok(VaultError::InvalidDeadline)));
    t.escrow(19, 10, 1_100);
    assert_eq!(t.contract.try_create_escrow(&t.depositor, &t.beneficiary, &t.token.address, &19, &10, &1_200), Err(Ok(VaultError::EscrowAlreadyExists)));
    assert!(t.contract.try_create_escrow(&t.depositor, &t.beneficiary, &t.token.address, &20, &2_000, &1_200).is_err());
    assert_eq!(t.contract.try_get_escrow(&t.depositor, &20), Err(Ok(VaultError::EscrowNotFound)));
    assert_eq!(t.token.balance(&t.contract.address), 10);
}

#[test]
fn escrow_requires_buyer_authorization_for_creation_and_release() {
    let t = Fixture::new();
    t.env.set_auths(&[]);
    assert!(t.contract.try_create_escrow(&t.depositor, &t.beneficiary, &t.token.address, &31, &100, &1_100).is_err());
    assert_eq!(t.token.balance(&t.depositor), 1_000);
    t.env.mock_all_auths();
    t.escrow(31, 100, 1_100);
    t.env.set_auths(&[]);
    assert!(t.contract.try_release_escrow(&t.depositor, &31).is_err());
    assert_eq!(t.contract.get_escrow(&t.depositor, &31).status, EscrowStatus::Pending);
    assert_eq!(t.token.balance(&t.contract.address), 100);
}

#[test]
fn failed_escrow_release_transfer_does_not_mark_record_final() {
    let t = Fixture::new();
    t.escrow(28, 125, 1_100);

    // Model a token transfer failure after creation. Contract state must roll back.
    token::StellarAssetClient::new(&t.env, &t.token.address).burn(&t.contract.address, &125);
    assert!(t.contract.try_release_escrow(&t.depositor, &28).is_err());
    assert_eq!(t.contract.get_escrow(&t.depositor, &28).status, EscrowStatus::Pending);
    assert_eq!(t.token.balance(&t.beneficiary), 0);
}

#[test]
fn escrow_terminal_states_cannot_be_crossed_or_reopened() {
    let t = Fixture::new();
    t.escrow(26, 100, 1_100);
    // Buyer may release before the deadline; once released, refund is forbidden.
    let released = t.contract.release_escrow(&t.depositor, &26);
    assert_eq!(released.status, EscrowStatus::Released);
    assert_eq!(t.contract.try_refund_escrow(&t.depositor, &26), Err(Ok(VaultError::EscrowFinalized)));
    assert_eq!(t.contract.try_release_escrow(&t.depositor, &26), Err(Ok(VaultError::EscrowFinalized)));

    let refunded_fixture = Fixture::new();
    refunded_fixture.escrow(27, 100, 1_100);
    refunded_fixture.set_timestamp(1_100);
    let refunded = refunded_fixture.contract.refund_escrow(&refunded_fixture.depositor, &27);
    assert_eq!(refunded.status, EscrowStatus::Refunded);
    assert_eq!(refunded_fixture.contract.try_release_escrow(&refunded_fixture.depositor, &27), Err(Ok(VaultError::EscrowFinalized)));
    assert_eq!(refunded_fixture.contract.try_refund_escrow(&refunded_fixture.depositor, &27), Err(Ok(VaultError::EscrowFinalized)));
    assert_eq!(refunded_fixture.token.balance(&refunded_fixture.depositor), 1_000);
    assert_eq!(refunded_fixture.token.balance(&refunded_fixture.beneficiary), 0);
}

#[test]
fn escrow_release_and_refund_fail_without_buyer_authorization() {
    let t = Fixture::new();
    t.escrow(29, 125, 1_100);

    // Neither terminal action may proceed when buyer authorization is absent.
    t.env.set_auths(&[]);
    assert!(t.contract.try_release_escrow(&t.depositor, &29).is_err());
    assert!(t.contract.try_refund_escrow(&t.depositor, &29).is_err());
    assert_eq!(t.contract.get_escrow(&t.depositor, &29).status, EscrowStatus::Pending);
    assert_eq!(t.token.balance(&t.contract.address), 125);
    assert_eq!(t.token.balance(&t.beneficiary), 0);
}

#[test]
fn escrow_keep_alive_extends_only_pending_records() {
    let t = Fixture::new();
    assert_eq!(t.contract.try_keep_alive_escrow(&t.depositor, &30), Err(Ok(VaultError::EscrowNotFound)));
    let before = t.escrow(30, 40, 1_100);
    t.contract.keep_alive_escrow(&t.depositor, &30);
    assert_eq!(t.contract.get_escrow(&t.depositor, &30), before);
    t.contract.release_escrow(&t.depositor, &30);
    assert_eq!(t.contract.try_keep_alive_escrow(&t.depositor, &30), Err(Ok(VaultError::EscrowFinalized)));
}

#[test]
fn deposit_moves_tokens_and_records_exact_fields() {
    let t = Fixture::new();
    let record = t.deposit(7, 250, 1_100);
    assert_eq!(record.depositor, t.depositor);
    assert_eq!(record.beneficiary, t.beneficiary);
    assert_eq!(record.token, t.token.address);
    assert_eq!(record.nonce, 7);
    assert_eq!(record.amount, 250);
    assert_eq!(record.unlock_timestamp, 1_100);
    assert!(!record.withdrawn);
    assert_eq!(t.token.balance(&t.depositor), 750);
    assert_eq!(t.token.balance(&t.contract.address), 250);
    assert_eq!(t.contract.get_vault(&t.depositor, &7), record);
}

#[test]
fn rejects_nonpositive_amounts_and_past_or_current_unlock() {
    let t = Fixture::new();
    for amount in [0_i128, -1] {
        assert_eq!(t.contract.try_deposit_timelock(&t.depositor, &t.beneficiary, &t.token.address, &1, &amount, &1_100), Err(Ok(VaultError::InvalidAmount)));
    }
    for unlock in [999_u64, 1_000] {
        assert_eq!(t.contract.try_deposit_timelock(&t.depositor, &t.beneficiary, &t.token.address, &1, &1, &unlock), Err(Ok(VaultError::InvalidUnlockTime)));
    }
    assert_eq!(t.token.balance(&t.depositor), 1_000);
    assert_eq!(t.token.balance(&t.contract.address), 0);
}

#[test]
fn prevents_early_withdraw_and_allows_exact_unlock_boundary() {
    let t = Fixture::new();
    t.deposit(1, 300, 1_100);
    t.set_timestamp(1_099);
    assert_eq!(t.contract.try_withdraw(&t.depositor, &1), Err(Ok(VaultError::Locked)));
    assert_eq!(t.token.balance(&t.contract.address), 300);
    t.set_timestamp(1_100);
    let record = t.contract.withdraw(&t.depositor, &1);
    assert!(record.withdrawn);
    assert_eq!(t.token.balance(&t.beneficiary), 300);
    assert_eq!(t.token.balance(&t.contract.address), 0);
}

#[test]
fn prevents_double_withdraw_and_nonce_reuse() {
    let t = Fixture::new();
    t.deposit(5, 100, 1_100);
    assert_eq!(t.contract.try_deposit_timelock(&t.depositor, &t.beneficiary, &t.token.address, &5, &1, &1_100), Err(Ok(VaultError::AlreadyExists)));
    t.set_timestamp(1_101);
    t.contract.withdraw(&t.depositor, &5);
    assert_eq!(t.contract.try_withdraw(&t.depositor, &5), Err(Ok(VaultError::AlreadyWithdrawn)));
    assert_eq!(t.contract.try_deposit_timelock(&t.depositor, &t.beneficiary, &t.token.address, &5, &1, &1_200), Err(Ok(VaultError::AlreadyExists)));
}

#[test]
fn vault_nonces_and_escrow_ids_are_scoped_to_their_owner() {
    let t = Fixture::new();
    let second_depositor = Address::generate(&t.env);
    token::StellarAssetClient::new(&t.env, &t.token.address).mint(&second_depositor, &500);

    let first_vault = t.deposit(42, 100, 1_100);
    let second_vault = t.contract.deposit_timelock(
        &second_depositor, &t.beneficiary, &t.token.address, &42, &150, &1_100,
    );
    assert_eq!(first_vault.nonce, second_vault.nonce);
    assert_eq!(t.token.balance(&t.contract.address), 250);
    assert_eq!(t.contract.get_vault(&t.depositor, &42).amount, 100);
    assert_eq!(t.contract.get_vault(&second_depositor, &42).amount, 150);

    let first_escrow = t.escrow(77, 50, 1_200);
    let second_buyer = Address::generate(&t.env);
    token::StellarAssetClient::new(&t.env, &t.token.address).mint(&second_buyer, &200);
    let second_escrow = t.contract.create_escrow(
        &second_buyer, &t.beneficiary, &t.token.address, &77, &75, &1_200,
    );
    assert_eq!(first_escrow.id, second_escrow.id);
    assert_eq!(t.contract.get_escrow(&t.depositor, &77).amount, 50);
    assert_eq!(t.contract.get_escrow(&second_buyer, &77).amount, 75);
}

#[test]
fn deposits_are_independent_and_missing_vaults_return_errors() {
    let t = Fixture::new();
    t.deposit(1, 100, 1_100);
    t.deposit(2, 200, 1_200);
    t.set_timestamp(1_100);
    t.contract.withdraw(&t.depositor, &1);
    assert!(!t.contract.get_vault(&t.depositor, &2).withdrawn);
    assert_eq!(t.token.balance(&t.contract.address), 200);
    assert_eq!(t.contract.try_get_vault(&t.depositor, &99), Err(Ok(VaultError::NotFound)));
    assert_eq!(t.contract.try_keep_alive(&t.depositor, &99), Err(Ok(VaultError::NotFound)));
    t.contract.keep_alive(&t.depositor, &2);
}

#[test]
fn requires_depositor_and_beneficiary_authorization() {
    let t = Fixture::new();
    t.deposit(1, 100, 1_100);
    let auths = t.env.auths();
    assert!(auths.iter().any(|(address, invocation)| address == &t.depositor && matches!(&invocation.function, AuthorizedFunction::Contract((contract, method, _)) if contract == &t.contract.address && method == &Symbol::new(&t.env, "deposit_timelock"))));
    t.set_timestamp(1_100);
    t.contract.withdraw(&t.depositor, &1);
    let auths = t.env.auths();
    assert!(auths.iter().any(|(address, invocation)| address == &t.beneficiary && matches!(&invocation.function, AuthorizedFunction::Contract((contract, method, _)) if contract == &t.contract.address && method == &symbol_short!("withdraw"))));
}

#[test]
fn failed_token_transfer_does_not_create_a_record() {
    let t = Fixture::new();
    // Insufficient balance makes the token contract reject the transfer.
    assert!(t.contract.try_deposit_timelock(&t.depositor, &t.beneficiary, &t.token.address, &9, &1_001, &1_100).is_err());
    assert_eq!(t.contract.try_get_vault(&t.depositor, &9), Err(Ok(VaultError::NotFound)));
    assert_eq!(t.token.balance(&t.depositor), 1_000);
}

#[test]
fn denied_authorization_does_not_move_funds_or_mark_withdrawn() {
    let t = Fixture::new();
    // Disable the fixture's mocked authorizations for this invocation.
    t.env.set_auths(&[]);
    assert!(t.contract.try_deposit_timelock(&t.depositor, &t.beneficiary, &t.token.address, &8, &100, &1_100).is_err());
    assert_eq!(t.token.balance(&t.depositor), 1_000);
    assert_eq!(t.contract.try_get_vault(&t.depositor, &8), Err(Ok(VaultError::NotFound)));

    t.env.mock_all_auths();
    t.deposit(8, 100, 1_100);
    t.set_timestamp(1_100);
    t.env.set_auths(&[]);
    assert!(t.contract.try_withdraw(&t.depositor, &8).is_err());
    assert!(!t.contract.get_vault(&t.depositor, &8).withdrawn);
    assert_eq!(t.token.balance(&t.contract.address), 100);
    assert_eq!(t.token.balance(&t.beneficiary), 0);
}
