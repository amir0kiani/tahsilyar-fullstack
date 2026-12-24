# Subscription queue policy

## Confirmed product rule

Purchasing a new Plus subscription must never cancel, overwrite, shorten, or consume the existing subscription. Each successful purchase creates its own subscription entitlement and its own isolated weighted-credit balance.

## Activation order

1. If the user has an entitlement that is currently usable (its time window has not ended and its own credit balance is greater than zero), a newly purchased entitlement is queued.
2. A queued entitlement receives no usable start time and cannot be consumed before activation. Its credit grant remains isolated from every other entitlement.
3. The current entitlement remains usable until the first of:
   - its scheduled end time; or
   - its own credit balance reaches zero.
4. Immediately after the current entitlement becomes unusable, activate the oldest queued entitlement. Set its start time to the activation timestamp and calculate its end time from that timestamp using the purchased plan duration.
5. If several queued purchases exist, activate them FIFO, one after another. Do not overlap their validity windows.
6. If a queued entitlement is cancelled/refunded before activation, it must never become active and its credit grant must be reversed.
7. A payment callback must be idempotent: the same verified payment must never create a second entitlement or grant credits twice.

## Credit isolation

- Each entitlement owns a separate credit grant and balance.
- Credits from a queued entitlement cannot be used to extend or replenish the current entitlement.
- Do not merge balances when a new purchase is made.
- On activation, the newly active entitlement exposes only its own balance.
- Any unused balance of an entitlement expires when that entitlement ends; it does not roll forward.

## State model

Use explicit subscription states such as `queued`, `active`, `expired`, `cancelled`, and `suspended`. A queued row has no active validity window until activation. Do not overload payment status to represent subscription queue state.

## Atomicity and concurrency

Payment verification, entitlement creation, credit grant creation, and queue placement must be committed in one database transaction. Lock the user's subscription/entitlement rows while deciding whether the purchase is active or queued. Credit reservation/settlement must lock the specific active entitlement so concurrent requests cannot overspend or charge a queued entitlement.

## Required tests

- Purchase while a usable entitlement exists: old entitlement unchanged; new entitlement queued; balances isolated.
- Old entitlement expires by time: next queued entitlement activates immediately.
- Old entitlement reaches zero credits first: next queued entitlement activates immediately.
- Multiple queued purchases activate FIFO without overlapping dates.
- Duplicate payment callback does not duplicate entitlement or credit grant.
- Refunded queued purchase is removed from activation order and its grant reversed.
- A queued entitlement cannot be charged by chat, plan generation, plan edit, or progress analysis.
- A new purchase after all prior entitlements are unusable activates immediately.
