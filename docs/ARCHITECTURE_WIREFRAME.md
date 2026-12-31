# Architecture Diagram & Interface Wireframe — Student Skill Token (SST)

## 1. System Architecture (Mermaid)

```mermaid
flowchart LR
    subgraph Users["Roles (Dedicated Test Wallets)"]
        A["Training Lead / Treasury (Wallet A)"]
        B["Learner / Delegate (Wallet B)"]
        C["Second Recipient (Wallet C)"]
    end

    subgraph Frontend["Static Web App (HTML / CSS / JS on Vercel)"]
        UI["Indigo · Slate · Cyan UI<br/>Skill Pathway | Award Credits |<br/>Learner Dashboard | Trainer Allowance"]
        E["ethers.js 6.13.5<br/>(Bundled UMD)"]
        CFG["Public Contract Config<br/>(ABI + Address + Chain ID)"]
        LS["Browser localStorage<br/>(UI-only labels & session log)"]
    end

    subgraph Wallet["Browser Wallet"]
        MM["MetaMask<br/>(Signs Writes · Account/Chain Events)"]
    end

    subgraph Chain["Ethereum Networks"]
        LH["Hardhat Local Node (31337)"]
        SEP["Ethereum Sepolia (11155111)"]
        SC["StudentSkillToken.sol (ERC-20)<br/>OpenZeppelin 5.2.0 · Solidity 0.8.20<br/>Fixed 1,000,000 SST · 18 decimals"]
    end

    A & B & C --> UI
    UI <--> LS
    UI --> CFG
    UI <--> E
    E <--> MM
    MM <--> LH
    MM <--> SEP
    LH --> SC
    SEP --> SC
```

## 2. Transaction & Delegated Allowance Flow (Mermaid)

```mermaid
sequenceDiagram
    actor A as Wallet A (Treasury)
    actor B as Wallet B (Learner / Delegate)
    actor C as Wallet C (Second Recipient)
    participant UI as SST Web App
    participant SC as StudentSkillToken (ERC-20)

    Note over A,SC: Deployment: A = 1,000,000 SST | B = 0 | C = 0
    A->>UI: Transfer 100 SST to B
    UI->>SC: transfer(B, 100e18)
    SC-->>UI: Confirmed (A=999,900, B=100)

    A->>UI: Approve B allowance 50 SST
    UI->>SC: approve(B, 50e18)
    SC-->>UI: Confirmed (Allowance A->B = 50; balances unchanged)

    B->>UI: Delegated transferFrom(A, C, 30)
    UI->>SC: transferFrom(A, C, 30e18)
    SC-->>UI: Confirmed (A=999,870, B=100, C=30, Allowance=20)

    B->>UI: Attempt transferFrom(A, C, 21)
    UI->>SC: estimateGas / transferFrom(A, C, 21e18)
    SC-->>UI: Revert: ERC20InsufficientAllowance (unchanged)

    C->>UI: Attempt transferFrom(A, B, 31)
    UI->>SC: estimateGas / transferFrom(A, B, 31e18)
    SC-->>UI: Revert: ERC20InsufficientAllowance (unchanged)

    A->>UI: Revoke allowance for B (0 SST)
    UI->>SC: approve(B, 0)
    SC-->>UI: Confirmed (Allowance=0, Supply=1,000,000)
```

## 3. Original Low-Fidelity Wireframe

```text
+---------------------------------------------------------------------------------+
| [TEST-ONLY PROTOTYPE] Balances & allowances on-chain; labels are interface-only |
+---------------------------------------------------------------------------------+
| [Logo] Student Skill Token [SST]         [● Hardhat/Sepolia] [0xAb12..34] [Disc]|
| [Skill Pathway] [Award Credits] [Learner Dashboard] [Trainer Allowance]         |
+---------------------------------------------------------------------------------+
| [Alert Banner: Network mismatch / Stale contract / MetaMask missing]            |
| [Live Tx Status: PENDING | CONFIRMED | REJECTED | CANCELLED + Hash/Gas/Link]    |
+---------------------------------------------------------------------------------+
| KPI: Name/Symbol | Fixed Supply (1M SST) | Your Balance | Contract Addr + Copy  |
+---------------------------------------------------------------------------------+
| SKILL PATHWAY (Default View)                                                    |
| +-----------------------------------------------------------------------------+ |
| | Token Activity Progress [=========>          ] 1/3 milestones with receipts | |
| +-----------------------------------------------------------------------------+ |
| +-----------------------------------+  +--------------------------------------+ |
| | 01 PRACTICE        [Default 10]   |  | CONFIRMED AWARD RECEIPT   [CONFIRMED]| |
| | Hands-on lab / exercise           |  | Label: Practice (UI-only)            | |
| | [Select Milestone] [Open in Tab]  |  | Tx: 0x... | Block #N | Gas | Fee     | |
| +-----------------------------------+  +--------------------------------------+ |
| +-----------------------------------+  +--------------------------------------+ |
| | 02 PROJECT         [Default 25]   |  | MILESTONE RECEIPT SLOT               | |
| | Applied mini-project              |  | Select milestone to preview & confirm| |
| | [Select Milestone] [Open in Tab]  |  | or cancel with no transfer.          | |
| +-----------------------------------+  +--------------------------------------+ |
| +-----------------------------------+  +--------------------------------------+ |
| | 03 MENTORING       [Default 15]   |  | AWARD CANCELLED           [CANCELLED]| |
| | Peer mentoring session            |  | No tx submitted; balances unchanged. | |
| +-----------------------------------+  +--------------------------------------+ |
+---------------------------------------------------------------------------------+
```

### Mobile Layout (`<= 640px`)
- Header wraps wallet badge/address neatly underneath brand title.
- Navigation tabs scroll horizontally with thumb-friendly pill targets.
- KPI cards stack vertically in 1 column.
- Each Skill Pathway milestone card stacks directly above its preview/receipt panel.
- Activity log table supports smooth horizontal scroll without overflowing the viewport.
