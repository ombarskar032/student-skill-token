# Student Skill Token (SST)

An educational, test-only ERC-20 fixed-supply token and responsive web application demonstrating verifiable token balances, direct credit awards, milestone receipts, and limited delegated spending.

> **Educational Prototype Disclaimer:** The on-chain ledger records only ERC-20 balances, transfers, and allowances. Milestone and activity labels (**Practice**, **Project**, **Mentoring**) are interface-only references stored in browser `localStorage`. SST does **not** collect personal data, handle real money, or verify identity, attendance, course completion, or accredited certification.

**Assignment:** Major Project Assignment — Bansal Group of Institutes, Indore  
**Instructor:** Ravindra Kumar Nayak, Blockchain Instructor

---

## 1. Key Features

- **Fixed-Supply ERC-20 Smart Contract (`contracts/StudentSkillToken.sol`)**
  - Name: `Student Skill Token`, Symbol: `SST`, Decimals: `18`
  - Fixed total supply: `1,000,000 SST` minted once to the deployer at construction
  - Uses OpenZeppelin Contracts `5.2.0` (`ERC20`) — intentionally omits external `mint`, `burn`, `payable` checkout, or custom ownership/pause
- **Responsive Indigo · Slate · Cyan Web Application (`frontend/`)**
  - Pure HTML/CSS/JavaScript with bundled offline `ethers.js 6.13.5` (no backend or database required; ready for Vercel static hosting)
  - Four navigation sections: **Skill Pathway**, **Award Credits**, **Learner Dashboard**, **Trainer Allowance**
  - **Group-Specific Feature (Skill Pathway):** Three sample milestones (**Practice**, **Project**, **Mentoring**). Coordinator selects a milestone, previews learner wallet, proposed SST reward, current balance, and gas estimate, then explicitly **Confirms** (executes real ERC-20 transfer and shows receipt directly beside the milestone) or **Cancels** (zero transaction sent, unchanged balances). Progress visual tracks confirmed token receipts only.
- **Full Wallet & Contract Safety**
  - MetaMask connect, disconnect/reset, live account & network change listeners (`accountsChanged`, `chainChanged`)
  - Network switcher for Hardhat Local (`31337`) and Ethereum Sepolia (`11155111`)
  - Stale contract configuration detection (`provider.getCode()` + metadata verification) and optional runtime address override for testing
  - Clear validation & error messages for invalid amounts/addresses, zero address, wallet rejection (`4001`), insufficient balance, exceeded allowance, and duplicate submissions
  - Transaction status panel with pending / confirmed / rejected / cancelled states, actual tx hash, block number, gas estimate, actual gas used & fee, and Sepolia Etherscan links

---

## 2. Technology Stack & Versions

| Component              | Version / Detail                                                                                                                 |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Solidity               | `0.8.20` (optimizer enabled, 200 runs)                                                                                           |
| OpenZeppelin Contracts | `5.2.0`                                                                                                                          |
| Hardhat                | `2.26.3`                                                                                                                         | http://127.0.0.1:4173 |
| Hardhat Toolbox        | `5.0.0` (with pinned compatible peers: `hardhat-ethers@3.0.8`, `hardhat-chai-matchers@2.0.8`, `hardhat-ignition-ethers@0.15.11`) |
| ethers.js              | `6.13.5` (also vendored to `frontend/vendor/ethers.umd.min.js`)                                                                  |
| Node.js                | `22.x` recommended (`package.json` specifies `>=22.0.0`; verified locally on `v26.13.1`)                                         |
| Wallet                 | MetaMask browser extension                                                                                                       |
| Frontend               | HTML5 / CSS3 / Vanilla JavaScript (no framework, no backend)                                                                     |
| Target Networks        | Hardhat Local (`31337`), Ethereum Sepolia (`11155111`)                                                                           |
| Hosting / VCS          | GitHub & Vercel static deployment                                                                                                |

---

## 3. Repository Structure

```text
Student Skill Token/
├── contracts/
│   └── StudentSkillToken.sol        # Fixed-supply ERC-20 token (1,000,000 SST)
├── test/
│   └── StudentSkillToken.test.js    # 12 automated Hardhat tests
├── scripts/
│   ├── deploy.js                    # Deploys contract, records public receipt & syncs frontend config
│   ├── generate-config.js           # Regenerates public ABI/address JSON + JS config
│   ├── demo-walkthrough.js          # Reproduces full Section 7 acceptance sequence & writes evidence
│   ├── copy-ethers.js               # Copies ethers 6.13.5 UMD bundle into frontend/vendor/
│   └── serve.js                     # Zero-dependency local static HTTP server for frontend/
├── frontend/
│   ├── index.html                   # 4-section responsive web app
│   ├── styles.css                   # Indigo / Slate / Cyan responsive styling
│   ├── app.js                       # MetaMask + ethers.js 6.13.5 logic & Skill Pathway
│   ├── config/
│   │   ├── contract-config.json     # Public ABI & network addresses (NO SECRETS)
│   │   └── contract-config.js       # Same public config exposed as window.SST_CONTRACT_CONFIG
│   └── vendor/
│       └── ethers.umd.min.js        # Exact ethers 6.13.5 browser bundle (offline-ready)
├── docs/
│   ├── ARCHITECTURE_WIREFRAME.md    # Mermaid diagrams & low-fidelity UI wireframe
│   ├── EVIDENCE.md                  # Authentic local test & walkthrough evidence + validation table
│   ├── EVIDENCE_DATA.json           # Machine-readable output from demo-walkthrough.js
│   ├── PROJECT_REPORT.md            # Complete submission-ready project report
│   └── SLIDE_DECK_OUTLINE.md        # 15-slide presentation structure
├── hardhat.config.js                # Hardhat config (31337 & 11155111)
├── vercel.json                      # Vercel static outputDirectory config ("frontend")
├── .env.example                     # Safe environment-variable template
├── .gitignore                       # Excludes node_modules, .env, artifacts, cache
├── package.json
├── package-lock.json
└── README.md
```

---

## 4. Prerequisites & Required Software

On a clean computer, install:

1. **Node.js `22.x` LTS** (includes `npm`) — https://nodejs.org/
2. **Git** — https://git-scm.com/
3. **MetaMask** browser extension — https://metamask.io/download/
4. _(For Sepolia deployment only)_ A free Sepolia HTTPS RPC URL (e.g., Alchemy or Infura) and a **dedicated test-only wallet** funded with Sepolia test ETH from a public faucet.

---

## 5. Clean-PC Installation & Safe Environment Setup

```bash
# 1. Clone the repository
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd "Student Skill Token"

# 2. Restore exact locked dependencies
npm ci
# (or `npm install` if modifying dependencies)

# 3. Ensure offline ethers 6.13.5 browser bundle matches node_modules
npm run vendor:ethers
```

### Safe Environment Configuration (Sepolia Only)

Local Hardhat commands do **not** require a `.env` file. For **Sepolia deployment only**, copy the example template:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Edit `.env` locally with your own **test-only** credentials:

| Variable               | Purpose                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| `SEPOLIA_RPC_URL`      | HTTPS endpoint for Ethereum Sepolia (`11155111`)                                                 |
| `DEPLOYER_PRIVATE_KEY` | Dedicated Sepolia **test** wallet private key (never real funds, never reuse local Hardhat keys) |
| `ETHERSCAN_API_KEY`    | _(Optional)_ Etherscan key for contract source verification                                      |
| `PORT`                 | _(Optional)_ Local static server port (default `4173`)                                           |

> **Security Rule:** `.env` is ignored by `.gitignore`. Never commit `.env`, private keys, recovery phrases, or secret RPC keys to source, frontend files, screenshots, or GitHub.

---

## 6. Compile, Test, Local Node, Deploy & Launch Commands

```bash
# 1. Compile Solidity 0.8.20 contract
npm run compile

# 2. Run all 12 automated Hardhat tests
npm test

# 3. Run the automated Section 7 acceptance walkthrough (fresh in-memory chain)
npm run demo:local
```

### Live Local Demo with MetaMask

1. **Terminal 1 — Start local Hardhat node (`http://127.0.0.1:8545`, Chain ID `31337`):**

   ```bash
   npm run node
   ```

   _(Keep this terminal running.)_

2. **Terminal 2 — Deploy `StudentSkillToken` locally & auto-generate public frontend config:**

   ```bash
   npm run deploy:local
   ```

   This writes the deployment metadata to `deployments/deployments.json` and regenerates:

   - `frontend/config/contract-config.json`
   - `frontend/config/contract-config.js`

3. **Regenerating public contract config manually (any time):**

   ```bash
   npm run config:sync
   ```

   Or explicitly for a known deployed address:

   ```bash
   node scripts/generate-config.js --chainId 11155111 --address 0xYOUR_CONTRACT_ADDRESS --txHash 0xYOUR_TX_HASH --blockNumber 1234567
   ```

4. **Terminal 2 — Start the static frontend server:**
   ```bash
   npm run serve
   ```
   Open `http://127.0.0.1:4173` in your browser.

### Local MetaMask Network Configuration

Add a custom network in MetaMask:

- **Network Name:** `Hardhat Local`
- **RPC URL:** `http://127.0.0.1:8545`
- **Chain ID:** `31337`
- **Currency Symbol:** `ETH`

Import **3 dedicated local test accounts** printed by `npm run node` as:

- **Wallet A (Treasury / Deployer):** Account `#0`
- **Wallet B (Learner / Delegate):** Account `#1`
- **Wallet C (Second Recipient):** Account `#2`

_(Never reuse Hardhat's publicly known local test keys on Sepolia or any real network!)_

---

## 7. Ethereum Sepolia Deployment & Vercel Hosting

### Sepolia Prerequisites & Steps

1. Create a **dedicated test wallet** in MetaMask (separate from any real wallet and separate from Hardhat accounts).
2. Obtain Sepolia test ETH from an official faucet (e.g., Alchemy Sepolia Faucet, Google Cloud Web3 Faucet, or Infura Faucet).
3. Populate `SEPOLIA_RPC_URL` and `DEPLOYER_PRIVATE_KEY` inside your local `.env`.
4. Deploy to Sepolia:
   ```bash
   npm run deploy:sepolia
   ```
5. The script automatically updates `deployments/deployments.json`, `frontend/config/contract-config.json`, and `frontend/config/contract-config.js`, and prints the Sepolia Etherscan links.
6. Commit and push the updated **public** config files (`deployments/deployments.json`, `frontend/config/contract-config.json`, `frontend/config/contract-config.js`) — **never `.env`**.

### Vercel Static Hosting Settings

This repository includes `vercel.json` configured for zero-build static hosting:

- **Framework Preset:** `Other`
- **Build Command:** _(leave empty / `null`)_
- **Output Directory:** `frontend`
- **Environment Variables needed on Vercel:** **None** (frontend reads public ABI/address config only)

### Live Deployment Links _(fill in after deploying with your accounts)_

| Resource                          | URL / Value                                          |
| --------------------------------- | ---------------------------------------------------- |
| Vercel Live Website               | `[Add your https://*.vercel.app URL]`                |
| GitHub Repository                 | `[Add your accessible repository URL]`               |
| Sepolia Contract Address          | `[Add deployed 0x... address or documented blocker]` |
| Sepolia Explorer Link (Contract)  | `[https://sepolia.etherscan.io/address/0x...]`       |
| Sepolia Explorer Link (Sample Tx) | `[https://sepolia.etherscan.io/tx/0x...]`            |

---

## 8. Usage Walkthrough (Section 7 Acceptance Criteria)

1. Connect **Wallet A** in MetaMask → verify `Student Skill Token (SST)`, `18` decimals, `1,000,000 SST` total supply, and `A = 1,000,000 SST`.
2. **Award Credits → Direct SST Transfer:** Transfer `100` SST from A to B → verify `A = 999,900 SST`, `B = 100 SST`.
3. **Trainer Allowance → Grant Spending Allowance:** With A connected, approve B for `50` SST → verify `allowance(A, B) = 50 SST`, balances unchanged.
4. Switch MetaMask to **Wallet B** → **Trainer Allowance → Delegated Transfer (`transferFrom`):** send `30` SST from A to C → verify `A = 999,870 SST`, `B = 100 SST`, `C = 30 SST`, remaining allowance `20 SST`.
5. Still on **Wallet B**, attempt `transferFrom(A, C, 21)` → rejected (`ERC20InsufficientAllowance`), state unchanged.
6. Switch to **Wallet C**, attempt `transferFrom(A, B, 31)` → rejected (`ERC20InsufficientAllowance`), state unchanged.
7. Switch back to **Wallet A** → click **Revoke to 0 SST** for B → verify allowance `0 SST`, total supply `1,000,000 SST`.
8. **Skill Pathway (Group-Specific Feature):**
   - Select **Practice**, enter learner wallet B and reward `10` SST, click **Preview Award** → **Confirm & Send** → verify `+10 SST` increase and confirmed receipt directly next to **Practice**.
   - Select **Mentoring**, enter wallet C and reward `10` SST, click **Preview Award** → **Cancel (No Transfer)** → verify cancelled notice appears next to **Mentoring** and balances are completely unchanged.

---

## 9. Expected vs. Actual Test Results (Local Hardhat `31337`)

All **12/12** automated tests passed (`npm test`, 921 ms). Summary of Section 7 acceptance walkthrough (`npm run demo:local`):

| Operation                              | Expected Result                              | Actual Result                                                    | Status |
| -------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------- | ------ |
| Initial deployment                     | A = 1,000,000; B = 0; C = 0                  | A = 1,000,000.0; B = 0.0; C = 0.0 (Block #1)                     | PASS   |
| A transfers 100 to B                   | A = 999,900; B = 100                         | A = 999,900.0; B = 100.0 (Block #2)                              | PASS   |
| A grants B allowance of 50             | Allowance = 50; balances unchanged           | Allowance(A,B) = 50.0; balances unchanged (Block #3)             | PASS   |
| B sends 30 from A to C                 | A = 999,870; B = 100; C = 30; allowance = 20 | A = 999,870.0; B = 100.0; C = 30.0; Allowance = 20.0 (Block #4)  | PASS   |
| B tries 21 more; C tries 31            | Both rejected; state unchanged               | Both reverted with `ERC20InsufficientAllowance`; state unchanged | PASS   |
| A revokes remaining allowance          | Allowance = 0; supply = 1,000,000            | Allowance(A,B) = 0.0; supply = 1,000,000.0 (Block #7)            | PASS   |
| Skill Pathway: Confirm Practice 10 SST | +10 SST to B; receipt saved                  | B: 100.0 → 110.0; tx confirmed (Block #8)                        | PASS   |
| Skill Pathway: Cancel Mentoring 10 SST | No tx sent; state unchanged                  | Client-side cancel; 0 tx sent; state unchanged                   | PASS   |

Full hashes, gas estimates, and actual fees are recorded in [`docs/EVIDENCE.md`](docs/EVIDENCE.md) and [`docs/EVIDENCE_DATA.json`](docs/EVIDENCE_DATA.json).

---

## 10. Known Limitations

- Fungible ERC-20 tokens record **balances, transfers, and allowances only** — they do not establish student identity, attendance, offline work, or accredited certification.
- Milestone labels and session activity history live in browser `localStorage` (not shared across devices or browsers).
- A single deployer wallet initially controls the treasury; production systems would use a multi-signature treasury.
- Hardhat's local node (`31337`) resets chain state on restart; redeploy and run `npm run config:sync` (or use the UI's Contract Configuration Override) when restarting.

---

## 11. Troubleshooting

| Issue                                                  | Solution                                                                                                                                                                                     |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EPERM` or peer dependency errors on `npm install`     | Use Node.js `22.x` LTS and run `npm ci` to use the committed `package-lock.json`.                                                                                                            |
| MetaMask "Stale or Missing Contract Deployment" banner | Local Hardhat node was restarted or wrong network selected. Run `npm run deploy:local`, refresh the page, or reset MetaMask account nonce (`Settings → Advanced → Clear activity tab data`). |
| MetaMask nonce too high on localhost                   | Reset activity tab data in MetaMask after restarting `npm run node`.                                                                                                                         |
| Wrong network warning                                  | Click **Switch Network** in the header to switch between Hardhat Local (`31337`) and Sepolia (`11155111`).                                                                                   |
| `Insufficient SST balance` or `Insufficient allowance` | Confirm the **correct wallet** (A, B, or C) is active in MetaMask before submitting.                                                                                                         |
| Missing `ethers.js` bundle error                       | Run `npm run vendor:ethers`.                                                                                                                                                                 |

---

## 12. Team Member Responsibilities _(update before final submission)_

| Name              | Enrollment No.   | Section     | Responsibilities                                                                   |
| ----------------- | ---------------- | ----------- | ---------------------------------------------------------------------------------- |
| `[Member 1 Name]` | `[Enrollment #]` | `[Section]` | Smart contract (`StudentSkillToken.sol`), Hardhat config, automated tests          |
| `[Member 2 Name]` | `[Enrollment #]` | `[Section]` | Frontend UI (Indigo/Slate/Cyan), Skill Pathway group feature, MetaMask integration |
| `[Member 3 Name]` | `[Enrollment #]` | `[Section]` | Deployment (Local/Sepolia/Vercel), evidence capture, report, presentation & README |
