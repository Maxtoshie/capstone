# UjuziChain source update notes

## Changes in this package

1. Retained the original V1 contract and its existing Sepolia address as the live demonstration deployment.
2. Retained the revised `UjuziChainV2.sol` source. V2 records the issuing institution, prevents duplicate credential IDs, rejects unknown/revoked credential operations, restricts revocation to the original issuer, supports institution removal and two-step admin transfer, and caps the optional certification fee.
3. Rebuilt `test/UjuziChainV2.test.js` as a clean, non-duplicated 15-case regression suite covering the V2 contract's main access-control, credential lifecycle, verification, fee and admin-transfer rules.
4. Corrected three stale expectations in `test/ujuzi_test.js`. The current competency engine imposes no 30% score floor: zero matched required skills, or an empty requirements list, produces 0.
5. Updated the README to make the V1/V2 deployment and frontend-ABI boundary explicit.

## Verification performed for this package

- `node --check test/UjuziChainV2.test.js` — passed (JavaScript syntax check).
- `node test/ujuzi_test.js` — passed: 8/8 competency-engine tests.
- `npm ci --ignore-scripts --no-audit --no-fund` — dependency installation did not complete in the available execution window. Consequently, Hardhat compilation and the 15 V2 contract tests were **not run** here. Do not represent them as passing until run locally.

## Important deployment boundary

- The active Sepolia address remains the V1 contract: `0xA40d77d6e31F5044C7151dAd78C8bA6C3313132F`.
- V2 is source code only in this package; it has not been deployed by this update.
- `frontend/js/config.js` remains pointed at V1. The frontend ABI/call sites need an explicit V2 integration and local/Sepolia verification before switching the address.
- No deployment transaction, new V2 address, mainnet gas measurement, durable retry queue, or RPC failover is claimed.

## Recommended next steps

From `Final_Version_of_the_Product/`:

```bash
npm ci
npm run compile
npm test
npm run test:legacy
```

After the full suite passes, deploy V2 only with a dedicated Sepolia test wallet and record the deployed address, transaction hash, block number and chain ID. Then update and test the frontend integration. Do not overwrite the V1 address in the report until the V2 deployment is independently confirmed.
