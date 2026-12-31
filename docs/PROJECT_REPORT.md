# Major Project Report — Student Skill Token (SST)

**Institution:** Bansal Group of Institutes, Indore  
**Instructor:** Ravindra Kumar Nayak, Blockchain Instructor  
**Team Members:** `[Member 1 – Enrollment – Section]`, `[Member 2 – Enrollment – Section]`, `[Member 3 – Enrollment – Section]`  
**Submission Date:** `[Date]`

---

## 1. Problem Statement & Objectives

Across academic courses, students complete practice labs, mini-projects, and peer mentoring sessions whose credit records are often scattered across spreadsheets, LMS modules, and chat logs. Learners cannot easily inspect a unified, tamper-evident record of credits issued to their address.

### Objectives
1. Design and deploy **Student Skill Token (SST)**, a fixed-supply ERC-20 token (`1,000,000 SST`, `18` decimals) using OpenZeppelin Contracts `5.2.0` and Solidity `0.8.20` with no external mint, burn, payable checkout, or custom ownership.
2. Build an original, responsive, zero-backend web application (**Indigo, Slate, and Cyan** theme) connecting directly to the deployed contract via MetaMask and `ethers.js 6.13.5`.
3. Implement the group-specific **Skill Pathway** feature covering **Practice**, **Project**, and **Mentoring** milestones with preview, explicit confirm/cancel controls, and side-by-side receipts.
4. Validate direct transfers, allowances, delegated transfers (`transferFrom`), revocations, and rejected edge cases through automated Hardhat tests and authentic transaction receipts.
5. Maintain strict educational honesty: label SST as a test-only prototype whose fungible ledger does **not** prove identity, attendance, offline work, or accredited certification.

---

## 2. Architecture & Design

See [`docs/ARCHITECTURE_WIREFRAME.md`](ARCHITECTURE_WIREFRAME.md) for full Mermaid system & sequence diagrams and the original low-fidelity desktop/mobile wireframe.

### Design Highlights
- **No backend or database:** Static frontend hosted on Vercel communicates directly with the blockchain via MetaMask (`window.ethereum`) and bundled `ethers.js 6.13.5`.
- **On-chain vs. Off-chain Separation:** Only token balances, transfers, and allowances are stored on-chain. Milestone labels and session receipt logs live locally in `localStorage` scoped by `(chainId, contractAddress)`.
- **Navigation Structure:** `Skill Pathway` · `Award Credits` · `Learner Dashboard` · `Trainer Allowance`.
- **Visual System:** Slate dark surface (`#0b1120` / `#131c31`), Indigo primary accents (`#4f46e5` / `#6366f1`), and Cyan verification highlights (`#06b6d4` / `#22d3ee`).

---

## 3. Smart Contract Specification (`contracts/StudentSkillToken.sol`)

| Property | Implementation |
| --- | --- |
| Contract Name / File | `StudentSkillToken` / `contracts/StudentSkillToken.sol` |
| Name / Symbol | `Student Skill Token` / `SST` |
| Decimals | `18` (OpenZeppelin `ERC20` default) |
| Total Supply | `1,000,000 * 10**18` (constant `INITIAL_SUPPLY`, minted once in constructor to `msg.sender`) |
| Standard | OpenZeppelin Contracts `5.2.0` (`ERC20`) |
| Disallowed Functions | Verified absent by automated ABI test: no `mint`, `burn`, `burnFrom`, `owner`, `transferOwnership`, `pause`, or `payable` checkout |
| Target Networks | Hardhat Local (`31337`) and Ethereum Sepolia (`11155111`) |

---

## 4. Application Functionality

1. **Wallet Connection:** MetaMask connection, address copy pill, network badge, one-click switcher (`31337` ↔ `11155111`), disconnect/reset, and reactive `accountsChanged` / `chainChanged` handlers.
2. **Contract Health Verification:** Checks `provider.getCode()` and verifies `name`, `symbol`, `decimals`, and `totalSupply` match expected SST parameters; includes a manual public address override for testing fresh or stale deployments.
3. **Skill Pathway (Group-Specific Feature):** Three milestone cards (**Practice**, **Project**, **Mentoring**). Selecting a milestone opens an inline preview showing learner wallet, reward amount, current balance, and gas estimate. Confirming sends a real ERC-20 `transfer()` and places the receipt directly beside the milestone; cancelling records a client-side cancellation with zero transactions sent. The Token Activity Progress bar strictly counts confirmed receipts.
4. **Award Credits:** Dedicated coordinator milestone award console plus direct `transfer(to, amount)` form for Treasury or Learner voluntary transfers.
5. **Learner Dashboard:** Live contract metadata, `balanceOf(address)` lookup for any wallet, visual supply share bar, contract override tool, and session receipt table.
6. **Trainer Allowance:** `approve(spender, amount)`, read-only `allowance(owner, spender)` lookup, delegated `transferFrom(from, to, amount)`, and one-click revoke (`approve(spender, 0)`).
7. **Validation & Feedback:** Blocks invalid addresses, zero address, invalid/negative/zero amounts (0 permitted on revoke), duplicate submissions while pending, disconnected state, wrong network, and unverified contract state. Displays readable errors for wallet rejection (`4001`), insufficient balance, and insufficient allowance.

---

## 5. Authentic Testing Evidence

Complete captured logs, transaction hashes, block numbers, gas estimates, actual fees, and the Expected-vs-Actual table are documented in [`docs/EVIDENCE.md`](EVIDENCE.md) and [`docs/EVIDENCE_DATA.json`](EVIDENCE_DATA.json).

- **Automated Hardhat Suite:** **12 / 12 passing** (921 ms) covering metadata, fixed supply, ABI safety, direct transfer, approve, `transferFrom`, insufficient balance revert, exceeded allowance revert (both B=21 and C=31), revocation, zero-address revert, full Section 7 end-to-end sequence, 10 SST milestone award, and 18-decimal precision.
- **Section 7 Walkthrough (`npm run demo:local`):** Deployed locally to `0x5FbDB2315678afecb367f032d93F642f64180aa3` (Chain ID `31337`, Block `1`). Every step matched expected balances and allowances exactly; B=21 and C=31 reverted with `ERC20InsufficientAllowance` leaving state unchanged; Practice 10 SST award increased B from `100.0` to `110.0`; Mentoring cancellation sent zero transactions.
- **Public Deployment Status:** Local deployment and static frontend serving verified (`200 OK` on all 6 assets). Public Sepolia (`11155111`) contract deployment and Vercel URL are ready to execute using the project scripts (`npm run deploy:sepolia` + `vercel.json`) once the team configures their dedicated Sepolia test wallet and RPC endpoint in `.env`.

---

## 6. Limitations

- **Fungibility & Meaning:** An ERC-20 token only proves ownership of fungible units; it does not prove who completed an offline task or act as a degree or accredited skill certificate.
- **Client-Side Labels:** Milestone labels and receipt logs are stored in browser `localStorage`, so clearing site storage or opening another device will not automatically restore labels (balances remain safe on-chain).
- **Single Treasury Key:** All initial supply belongs to the deployer address; losing that key freezes undistributed treasury funds.
- **Local Chain Persistence:** Restarting `hardhat node` clears local state and requires redeploying and regenerating public contract configuration.

---

## 7. Team Contributions *(complete before submission)*

| Name | Enrollment Number | Section | Contribution |
| --- | --- | --- | --- |
| `[Member 1]` | `[Enrollment #]` | `[Section]` | Smart contract design, OpenZeppelin ERC-20 integration, Hardhat test suite |
| `[Member 2]` | `[Enrollment #]` | `[Section]` | Responsive UI (Indigo/Slate/Cyan), Skill Pathway feature, validation & feedback |
| `[Member 3]` | `[Enrollment #]` | `[Section]` | Deployment scripts, Sepolia/Vercel setup, evidence capture, report & slides |

---

## 8. Proposed Improvements

1. **Multi-Signature Treasury:** Require multiple instructor approvals (e.g., Safe) before large treasury distributions or allowances.
2. **Event-Based On-Chain History Indexing:** Read historical `Transfer` and `Approval` events via RPC logs or a lightweight indexer so history persists across browsers.
3. **Verifiable Attestations (Optional Non-Transferable Layer):** Pair SST credit demos with optional, consent-based EAS attestations or soulbound tokens if verifiable completion records are ever needed.
4. **Automated CI Pipeline:** Add GitHub Actions running `npm ci`, `npm run compile`, and `npm test` on every pull request.
5. **Accessibility Enhancements:** Add keyboard focus traps on confirmation previews and full ARIA live-region announcements for screen readers.
