# Authentic Testing & Validation Evidence — Student Skill Token (SST)

> **Source of truth:** Every hash, block number, gas estimate, fee, and balance below was captured directly from executing `npm test` and `npm run demo:local` on this repository. Machine-readable copy: [`docs/EVIDENCE_DATA.json`](EVIDENCE_DATA.json).

---

## 1. Environment & Compilation

- **Timestamp:** `2026-12-22T04:36:28.497Z`
- **Network:** Hardhat local in-process network (`chainId: 31337`)
- **Compiler:** Solidity `0.8.20` (`evm target: paris`, optimizer enabled, 200 runs)
- **OpenZeppelin Contracts:** `5.2.0`
- **ethers.js:** `6.13.5`
- **Hardhat:** `2.26.3`
- **Local Node.js runtime:** `v26.13.1` *(project specifies `>=22.0.0`; recommended LTS is Node `22.x`)*
- **Compilation output:** `Compiled 6 Solidity files successfully (evm target: paris).`

---

## 2. Automated Hardhat Test Output (`npm test`)

```text
  StudentSkillToken (SST)
    √ 1. Sets exact metadata and mints fixed 1,000,000 SST supply once to deployer (702ms)
    √ 2. Exposes standard ERC-20 ABI with no external mint, burn, payable checkout, or custom ownership
    √ 3. Transfers SST directly from treasury A to recipient B and emits Transfer event
    √ 4. Approves spender allowance without changing balances and emits Approval event
    √ 5. Executes delegated transferFrom within approved allowance and decrements allowance
    √ 6. Rejects direct transfer when sender balance is insufficient
    √ 7. Rejects delegated transferFrom exceeding remaining allowance or from unauthorized wallet
    √ 8. Revokes remaining allowance to zero and blocks subsequent delegated spending
    √ 9. Rejects invalid zero-address receiver and spender operations
    √ 10. Passes the complete Section 7 acceptance sequence end-to-end
    √ 11. Supports 10 SST milestone award transfer while keeping supply fixed
    √ 12. Preserves exact 18-decimal precision for fractional token transfers

  12 passing (921ms)
```

---

## 3. Walkthrough Accounts & Deployment Receipt (`npm run demo:local`)

| Role | Address (Local Hardhat Default — Never Use on Public Networks) |
| --- | --- |
| A (Treasury / Deployer) | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| B (Recipient / Delegate) | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` |
| C (Second Recipient) | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` |

### Contract Deployment Details

| Field | Value |
| --- | --- |
| Chain ID | `31337` |
| Contract Address | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| Token Metadata | `Student Skill Token` (`SST`), `18` decimals, `1,000,000.0 SST` |
| Deployment Tx Hash | `0x724c6e850833e2edd862535ea54f15ffdf411dcd2e846471015aff613ea20187` |
| Block Number | `1` |
| Gas Estimate | `559083` |
| Actual Gas Used | `559083` |
| Gas Price (wei) | `1875000000` |
| Actual Fee (ETH / wei) | `0.001048280625 ETH` (`1048280625000000` wei) |

---

## 4. Expected-vs-Actual Validation Table (Section 7 + Group Feature)

| # | Operation | Expected Result | Actual Result | Tx Hash / Revert Reason | Block | Gas Est. / Used | Actual Fee (ETH) | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Initial deployment | A=1,000,000; B=0; C=0 | A=1,000,000.0; B=0.0; C=0.0 | `0x724c6e85...20187` | 1 | 559,083 / 559,083 | `0.001048280625` | **PASS** |
| 2 | A transfers 100 SST to B | A=999,900; B=100 | A=999,900.0; B=100.0 | `0x9e361778...373db` | 2 | 51,632 / 51,632 | `0.000091373235437904` | **PASS** |
| 3 | A grants B allowance of 50 SST | Allowance=50; balances unchanged | A=999,900.0; B=100.0; Allow(A→B)=50.0 | `0xf4a3a994...9b914` | 3 | 46,383 / 46,383 | `0.000077636798579577` | **PASS** |
| 4 | B sends 30 SST from A to C (`transferFrom`) | A=999,870; B=100; C=30; Allowance=20 | A=999,870.0; B=100.0; C=30.0; Allow(A→B)=20.0 | `0x8507efa8...906f34` | 4 | 57,665 / 57,665 | `0.000091678876301245` | **PASS** |
| 5a | B tries `transferFrom(A, C, 21)` | Rejected; state unchanged | Reverted: `ERC20InsufficientAllowance(..., 20e18, 21e18)`; unchanged=`true` | Reverted (no receipt) | — | Rejected pre-commit | `0` | **PASS** |
| 5b | C tries `transferFrom(A, B, 31)` | Rejected; state unchanged | Reverted: `ERC20InsufficientAllowance(..., 0, 31e18)`; unchanged=`true` | Reverted (no receipt) | — | Rejected pre-commit | `0` | **PASS** |
| 6 | A revokes remaining allowance (`approve(B, 0)`) | Allowance=0; supply=1,000,000 | Allow(A→B)=0.0; Supply=1,000,000.0 | `0xc57380d8...4c34` | 7 | 29,355 / 24,399 | `0.000034050281469066` | **PASS** |
| 7a | Group Feature: Confirm **Practice** (10 SST → B) | +10 SST to B; receipt saved | B: `100.0` → `110.0` (A: `999,870.0` → `999,860.0`) | `0x7af2401d...44502` | 8 | 34,520 / 34,520 | `0.0000464706822954` | **PASS** |
| 7b | Group Feature: Cancel **Mentoring** (10 SST → C) | No tx sent; state unchanged | `transactionSent: false`; unchanged=`true` | Cancelled client-side | — | `0` | `0` | **PASS** |

---

## 5. Static Frontend Smoke Check

All static frontend assets served by `node scripts/serve.js` returned HTTP `200 OK` and `frontend/app.js` passed `node --check`:
- `/` → `200`
- `/styles.css` → `200`
- `/app.js` → `200`
- `/vendor/ethers.umd.min.js` → `200`
- `/config/contract-config.js` → `200`
- `/config/contract-config.json` → `200`

---

## 6. Interactive UI & Public Deployment Checklist *(to capture with browser + user accounts)*

| Check | Status | Notes / Screenshot File |
| --- | --- | --- |
| Milestone cancellation (no tx) | Implemented | Verified in `demo-walkthrough.js` & `app.js`; capture UI screenshot |
| Invalid amount (negative, letters, `0`, >18 decimals) | Implemented | Handled in `validateAmount()` |
| Invalid address (malformed, `0x000...000`) | Implemented | Handled in `validateAddress()` |
| MetaMask wallet rejection (`4001`) | Implemented | Handled in `parseWalletError()` |
| Incorrect network detection + switcher | Implemented | `healthBanner` + `wallet_switchEthereumChain` |
| Stale contract address detection | Implemented | `provider.getCode()` + metadata verification + override input |
| Account switch (`accountsChanged`) & network switch (`chainChanged`) | Implemented | Clears pending previews & refreshes live balances |
| Phone-sized responsive layout (~390px) | Implemented | `@media (max-width: 640px)` single-column cards & scrollable nav |
| Sepolia deployment (`11155111`) | Pending user RPC/wallet | Run `npm run deploy:sepolia` with `.env`; record address & Etherscan URL here |
| Vercel public URL | Pending user account | Deploy repo root with `vercel.json`; paste `https://*.vercel.app` URL here |
