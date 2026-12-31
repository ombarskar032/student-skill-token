# Student Skill Token (SST) — Presentation Outline (15 Slides Max)

> Prepared for converting directly into PowerPoint (`.pptx`). Every slide respects the 15-slide maximum and matches the Indigo / Slate / Cyan visual theme.

---

### Slide 1 — Title & Team Details
- **Title:** Student Skill Token (SST) — ERC-20 Learning Rewards Prototype
- **Subtitle:** Major Project Assignment · Bansal Group of Institutes, Indore
- **Instructor:** Ravindra Kumar Nayak, Blockchain Instructor
- **Team Members:** `[Name 1 – Enrollment – Section]`, `[Name 2 – Enrollment – Section]`, `[Name 3 – Enrollment – Section]`
- **Date:** `[Submission Date]`

### Slide 2 — Problem Statement & Scope
- Fragmented learning reward records across tools make it hard for learners to inspect issued credits.
- Goal: Fixed-supply ERC-20 token letting learners verify balances, transfers, and limited delegated spending.
- **Honest Scope:** Educational test-only prototype. Fungible tokens do **not** verify identity, attendance, course completion, or accredited certificates.

### Slide 3 — Objectives & Intended Roles
- **Training Lead / Treasury (Wallet A):** Holds initial 1,000,000 SST; distributes milestone awards & approves trainer allowance.
- **Learner / Delegate (Wallet B):** Checks holdings, transfers voluntarily, acts as trainer delegate within approved allowance.
- **Second Recipient (Wallet C):** Receives delegated transfers; unauthorized attempts rejected.

### Slide 4 — Technology Stack
- **Smart Contract:** Solidity `0.8.20` · OpenZeppelin Contracts `5.2.0`
- **Development & Testing:** Hardhat `2.26.3` · `@nomicfoundation/hardhat-toolbox` · Node.js `22.x`
- **Frontend & Web3:** HTML5 / CSS3 / Vanilla JS · `ethers.js 6.13.5` · MetaMask
- **Hosting & VCS:** GitHub · Vercel (Static Frontend)
- **Networks:** Hardhat Local (`31337`) · Ethereum Sepolia (`11155111`)

### Slide 5 — System Architecture
- Insert Mermaid diagram rendered from `docs/ARCHITECTURE_WIREFRAME.md`
- Highlight **no backend / no database** design: static Vercel frontend talks directly through MetaMask + `ethers.js` to the on-chain ERC-20 contract.
- Activity labels live strictly in browser `localStorage`; token ledger lives on-chain.

### Slide 6 — Smart Contract Design (`StudentSkillToken.sol`)
- Name: `Student Skill Token` · Symbol: `SST` · Decimals: `18`
- Fixed supply: `1,000,000 * 10**18` minted once in constructor to deployer.
- Inherits standard OpenZeppelin `ERC20`.
- **Intentionally excluded:** external `mint`, `burn`, `payable` checkout, custom ownership/pause.

### Slide 7 — Workflow & Acceptance Sequence
- Insert Sequence Diagram from `docs/ARCHITECTURE_WIREFRAME.md`
- Step-by-step A → B (100 SST), A approves B (50 SST), B `transferFrom` A → C (30 SST), B=21 & C=31 rejected, A revokes allowance (0 SST).

### Slide 8 — Original UI Design (Indigo · Slate · Cyan)
- Insert original wireframe (`docs/ARCHITECTURE_WIREFRAME.md`).
- 4-section navigation: **Skill Pathway**, **Award Credits**, **Learner Dashboard**, **Trainer Allowance**.
- Responsive desktop, tablet, and phone layouts.

### Slide 9 — Group-Specific Feature: Skill Pathway
- Three sample milestones: **Practice** (10 SST), **Project** (25 SST), **Mentoring** (15 SST).
- Coordinator selects milestone → previews learner wallet, proposed reward, gas estimate → confirms or cancels.
- **Confirmed receipt** (hash, block, gas, actual fee, before/after balance) renders directly next to the milestone.
- **Cancelled action** sends zero transactions and displays cancellation notice.
- Token Activity Progress bar strictly counts confirmed transfer receipts (not academic completion).

### Slide 10 — Live Interface Screenshots (Replace with Real Captures)
- Screenshot 1: **Skill Pathway** with confirmed Practice receipt (10 SST) and cancelled Mentoring card.
- Screenshot 2: **Learner Dashboard** showing live metadata, balance lookup, and activity table.
- Screenshot 3: **Trainer Allowance** showing approved allowance & `transferFrom`.
- Screenshot 4: **Phone-sized responsive view** (~390px wide).

### Slide 11 — Automated Hardhat Test Results
- 12 passing automated tests (`test/StudentSkillToken.test.js`):
  - Metadata & fixed supply, ABI safety (no mint/burn/payable/owner), transfer, approve, `transferFrom`, insufficient balance revert, exceeded allowance revert, revocation, zero-address revert, full Section 7 sequence, 10 SST milestone award, 18-decimal precision.
- Insert authentic screenshot/output of `npm test` run.

### Slide 12 — Expected vs. Actual Validation Evidence
- Table summarizing exact results from `docs/EVIDENCE.md`:
  - Deployment (`A=1,000,000; B=0; C=0`)
  - Transfer 100 (`A=999,900; B=100`)
  - Approve 50 (`Allowance=50`)
  - Delegated 30 (`A=999,870; B=100; C=30; Allowance=20`)
  - Rejected 21 (B) & 31 (C) (both reverted, state unchanged)
  - Revoke (`Allowance=0; Supply=1,000,000`)
  - Group Feature: Confirm 10 SST (`+10 SST`), Cancel second (no tx)

### Slide 13 — Deployment, Links & Security Hygiene
- **Local Deployment:** Chain ID `31337` · Contract address & tx hash from evidence.
- **Sepolia Deployment:** Chain ID `11155111` · `[Contract Address & Etherscan Link — or documented blocker]`
- **Vercel Live URL:** `[https://your-project.vercel.app]`
- **GitHub Repo URL:** `[https://github.com/your-org/student-skill-token]`
- **Security:** `.env` excluded via `.gitignore`, public ABI/address only, dedicated test wallets, zero private keys in repo/UI/screenshots.

### Slide 14 — Live Demo Plan
1. Show fresh balance readout & Skill Pathway disclaimer.
2. Execute a **successful transfer / milestone award** (confirm in MetaMask, show hash & receipt beside milestone).
3. Attempt a **rejected operation** (exceeded allowance or user rejection) and confirm balances remain unchanged.
4. Show **cancel** path on a second milestone.

### Slide 15 — Limitations, Future Work & Individual Contributions
- **Limitations:** Fungible tokens cannot prove identity or offline completion; local `localStorage` labels are browser-specific.
- **Future Work:** Optional soulbound/EAS attestations (with explicit consent), subgraph indexing for shared history, multi-sig treasury.
- **Team Contributions Table:** `[Member 1: Contract & Tests]`, `[Member 2: Frontend & Skill Pathway]`, `[Member 3: Deployment, Evidence & Docs]`.
