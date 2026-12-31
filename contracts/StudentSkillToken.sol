// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title StudentSkillToken
 * @notice Fixed-supply ERC-20 educational prototype token (SST).
 * @dev
 *  - Name: Student Skill Token
 *  - Symbol: SST
 *  - Decimals: 18 (OpenZeppelin ERC20 default)
 *  - Total Supply: 1,000,000 SST minted once to the deployer at deployment.
 *  - Intentionally omits external mint, burn, payable checkout, and ownership extensions.
 *  - Activity/milestone labels exist strictly in the frontend interface; this ledger only
 *    records balances, transfers, and allowances. It does not verify identity or completion.
 */
contract StudentSkillToken is ERC20 {
    /// @notice Fixed total token supply in base units (1,000,000 * 10^18).
    uint256 public constant INITIAL_SUPPLY = 1_000_000 * 10 ** 18;

    /**
     * @notice Deploys Student Skill Token and mints the entire fixed supply to the deployer.
     */
    constructor() ERC20("Student Skill Token", "SST") {
        _mint(msg.sender, INITIAL_SUPPLY);
    }
}
