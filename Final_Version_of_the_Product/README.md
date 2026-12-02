# UjuziChain — Decentralized Credential and Competency Infrastructure

**Capstone prototype | Ethereum Sepolia | Solidity 0.8.19 | Hardhat 2.x**

- Live demonstration: https://ujuzichain.netlify.app
- Repository: https://github.com/Maxtoshie/capstone
- Existing V1 Sepolia contract: `0xA40d77d6e31F5044C7151dAd78C8bA6C3313132F`
- Revised V2 source: `contracts/UjuziChainV2.sol`

> **Important deployment status:** The address above is the original V1 deployment. The revised V2 source includes issuer-specific credential ownership, but it has **not** been deployed to Sepolia by this repository revision. The frontend ABI and current configuration remain on the V1 interface; V2 frontend integration is therefore still pending. Do not assume that the live URL or V1 address has the V2 security properties. Deploy V2 to a new address, adapt and test the frontend ABI against the V2 interface, and update `frontend/js/config.js` and the report only after deployment is verified.

## 1. What the prototype does

UjuziChain explores a workflow that combines:
1. A blockchain registry for institution-issued credential records.
2. Wallet-based interaction through MetaMask and ethers.js.
3. Browser-side SHA-256 hashing of selected documents (the document is not uploaded by the hashing function).
4. A competency-screening demonstration with a direct-application path and a simulation-required path.
5. A recruiter-facing credential lookup and a prototype institutional-attestation request flow.

The project is an **engineering reference prototype**, not a production credential authority, national qualifications database, or standards-compliant W3C Verifiable Credentials wallet.

## 2. Implemented features and limitations

| Area | Current implementation | Limitation / qualification |
|---|---|---|
| Credential registry | Solidity contract; V1 deployed on Sepolia; revised V2 source in repository | V2 has not been deployed. V1 permits cross-institution revocation and overwrite. |
| V2 issuer ownership | V2 source stores `issuer` per credential and checks it during revocation | Requires fresh deployment and frontend ABI integration; existing V1 state cannot be upgraded in place. |
| Wallet login | MetaMask signature flow in browser | Client-side role/session state is not server-enforced identity or authorization. |
| Document hashing | SHA-256 using Web Crypto API | Hashing is not zero-knowledge proof and does not itself establish issuer authenticity. |
| Competency engine | `UjuziEngine.js` computes skill overlap and a 70% threshold | Current dashboard has a fixed 30%/70% demonstration mode. These displayed scores are not generated from candidate skill profiles. |
| Simulation | Single-question demonstration pathway | Not a validated psychometric or occupational assessment. |
| Attestation request | Netlify function sends email when provider configuration exists | Request persistence and cross-device workflow are not a production registrar case-management system. |
| Verification | Read-only contract call | Depends on RPC availability and correct contract address/ABI. |

## 3. Repository structure

```text
Final_Version_of_the_Product/
├── contracts/
│   ├── UjuziChain.sol
│   └── UjuziChainV2.sol
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── dashboard.html
│   ├── verify-request.html
│   └── js/
│       ├── auth.js
│       ├── chain.js
│       ├── config.js
│       ├── dashboard.js
│       └── services/UjuziEngine.js
├── netlify/functions/send-verification.js
├── scripts/deploy.js
├── scripts/deployV2.js
├── test/
│   ├── UjuziChainV2.test.js
│   └── ujuzi_test.js
├── hardhat.config.js
├── package.json
└── README.md
```

## 4. Prerequisites

- Node.js 20 or later (LTS recommended).
- npm bundled with Node.js.
- Git.
- MetaMask browser extension for wallet interactions.
- Sepolia test ETH from a reputable faucet for deployment and state-changing tests.
- A Sepolia RPC endpoint and a dedicated test wallet for deployment.

Never use a wallet containing production funds for development. Never commit `.env`, private keys, API keys, or seed phrases.

## 5. Local installation

```bash
git clone https://github.com/Maxtoshie/capstone.git
cd capstone/Final_Version_of_the_Product
npm install
```

Check versions:

```bash
node --version
npm --version
npx hardhat --version
```

## 6. Environment configuration

Create `.env` in this directory (it is ignored by Git):

```dotenv
ALCHEMY_API_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
PRIVATE_KEY=YOUR_DEDICATED_TEST_WALLET_PRIVATE_KEY
```

Use a dedicated Sepolia-only wallet. Do not put a real wallet key in source control, screenshots, reports, or shared documentation.

## 7. Compile and test

```bash
npm run compile
npm test
```

The V2 regression suite contains 15 focused cases covering:
- admin-only institution registration/removal;
- approved issuer checks;
- credential issuer ownership;
- cross-institution revocation rejection;
- duplicate credential rejection;
- zero and unknown credential identifiers;
- revocation state and verification output;
- fee bounds and payment behaviour;
- two-step admin transfer.

Run the older JavaScript competency tests separately:

```bash
npm run test:legacy
```

**Evidence discipline:** Record the actual command output and test count at the time of review. Do not copy an earlier test count into a submission if the suite has changed.

## 8. Deploy revised V2 to Sepolia

Deployment is a state-changing blockchain operation and consumes Sepolia test ETH. First ensure `.env` is configured and tests pass.

```bash
npm run deploy:sepolia:v2
```

The script prints the newly deployed address. Save the deployment transaction hash, block number, deployer address, chain ID, and contract address. Verify the contract on a block explorer where possible.

Only after successful deployment:
1. Update the frontend ABI and call sites for the V2 interface, including the four-value `verifyCredential` return shape and the V2 credential getter.
2. Update `frontend/js/config.js` with the new V2 address.
3. Test issue, verify, revoke, cross-issuer rejection, duplicate IDs, and unknown-ID handling on Sepolia.
4. Update the report with the actual deployment evidence.

The existing V1 address cannot acquire V2 code by changing the frontend configuration. Deploying V2 creates a new contract address and a new registry.

## 9. Run the frontend locally

The frontend is static HTML/JavaScript. From this project directory:

```bash
npx --yes serve frontend
```

Open the local URL printed by `serve` (commonly `http://localhost:3000`). Connect MetaMask to Sepolia. Browser wallet features may not work when opening files directly with `file://`; use a local HTTP server.

## 10. Transaction and reliability behaviour

For production-quality operation, the client should distinguish:
- wallet rejection;
- transaction submitted / pending;
- transaction mined and successful;
- transaction reverted;
- RPC timeout or unavailable endpoint;
- receipt unavailable / confirmation pending.

A retry must not blindly resubmit an issuance. Use the same credential ID as an idempotency key, check contract state before retrying, and rely on the contract's duplicate-ID guard. For an uncertain broadcast, first query the transaction hash and credential state. Do not display success until a successful receipt or a successful read-back confirms the expected state.

The current prototype does not implement a durable queue, multi-provider failover, automated retry scheduler, or server-side transaction reconciliation. These are production recommendations, not completed features.

## 11. Gas-cost model

Sepolia test ETH has no ordinary market value and is intended for testing. Production transactions require real network fees.

For a state-changing transaction:

`Fee (ETH) = gas used × effective gas price (gwei) ÷ 1,000,000,000`

`Fee (fiat) = fee (ETH) × ETH/fiat exchange rate`

Credential issuance, revocation, institution administration, and optional on-chain certification are transactions. A `view` verification call does not require the caller to pay transaction gas, although an RPC provider may charge for infrastructure/API usage. Actual production costs depend on measured gas, network base fee, priority fee, chain, and ETH exchange rate. No mainnet cost measurement is claimed in this project.

## 12. Security and governance boundaries

- Admin approval is a governance trust root. A production deployment should use documented due diligence and preferably multi-signature administration.
- An institution wallet can issue credentials while approved and can revoke only credentials it originally issued under revised V2.
- Removing an institution prevents future calls that require current approval; historical credentials remain verifiable and their issuer address remains recorded.
- Wallet signatures prove control of a wallet key, not a person's civil identity.
- Public-chain data is persistent. Do not put names, national identifiers, or raw document hashes on-chain without a privacy and threat assessment.
- Browser-side login, roles, matching and simulation results can be manipulated by a user. Server-side or independently verifiable enforcement is required before using these decisions for real hiring.
- A hash is an integrity fingerprint, not a zero-knowledge proof, and does not prove that a document was issued by a legitimate institution.

## 13. Troubleshooting

| Symptom | Checks |
|---|---|
| Hardhat cannot connect to Sepolia | Check RPC URL, API quota, internet connectivity and `.env` variable names. |
| Deployment fails | Check Sepolia ETH balance, private key formatting, compiler version and RPC status. |
| MetaMask reports wrong network | Switch wallet to Sepolia (chain ID 11155111). |
| Contract call reverts | Check contract address, ABI version, issuer approval, credential ID and caller wallet. |
| Credential lookup fails | Check RPC availability, chain ID and that the address is the deployed registry. |
| Email is not sent | Confirm the Netlify environment has the required email-provider API key and verified sender/domain. |
| Local frontend cannot connect wallet | Serve over HTTP rather than opening the HTML file directly. |

## 14. Known limitations and future work

The prototype is testnet-only; its current live address points to V1; V2 requires deployment and frontend ABI/configuration alignment. The dashboard's 30%/70% scores are explicitly demonstration fixtures. The simulation is one question and is not validated. Attestation workflow persistence is limited. Browser-side access control is not a production security boundary. The three-recruiter evaluation is exploratory and cannot establish generalizable trust, efficiency, or hiring outcomes.

Future work includes registrar and regulator co-design, integration with national qualification authorities, standards-based verifiable credentials, secure backend authorization, durable transaction monitoring, key recovery and rotation, multi-signature governance, privacy threat modelling, a larger evaluation, and production-network cost measurements.

## 15. Academic positioning

UjuziChain is proposed as a complementary verification reference design that could interoperate with national qualification and accreditation systems. It is not intended to replace KNQA, KNEC, CUE, universities, or existing national digital verification services.
