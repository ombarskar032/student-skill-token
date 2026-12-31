const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("StudentSkillToken (SST)", function () {
  const EXPECTED_NAME = "Student Skill Token";
  const EXPECTED_SYMBOL = "SST";
  const EXPECTED_DECIMALS = 18n;
  const EXPECTED_SUPPLY = ethers.parseUnits("1000000", 18);

  async function deployFixture() {
    const [treasuryA, delegateB, recipientC, otherD] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("StudentSkillToken");
    const token = await Factory.connect(treasuryA).deploy();
    await token.waitForDeployment();
    return { token, treasuryA, delegateB, recipientC, otherD };
  }

  it("1. Sets exact metadata and mints fixed 1,000,000 SST supply once to deployer", async function () {
    const { token, treasuryA, delegateB, recipientC } = await deployFixture();

    expect(await token.name()).to.equal(EXPECTED_NAME);
    expect(await token.symbol()).to.equal(EXPECTED_SYMBOL);
    expect(await token.decimals()).to.equal(EXPECTED_DECIMALS);
    expect(await token.totalSupply()).to.equal(EXPECTED_SUPPLY);
    expect(await token.INITIAL_SUPPLY()).to.equal(EXPECTED_SUPPLY);
    expect(await token.balanceOf(treasuryA.address)).to.equal(EXPECTED_SUPPLY);
    expect(await token.balanceOf(delegateB.address)).to.equal(0n);
    expect(await token.balanceOf(recipientC.address)).to.equal(0n);
  });

  it("2. Exposes standard ERC-20 ABI with no external mint, burn, payable checkout, or custom ownership", async function () {
    const { token } = await deployFixture();
    const fnNames = token.interface.fragments
      .filter((f) => f.type === "function")
      .map((f) => f.name.toLowerCase());

    const forbidden = [
      "mint",
      "burn",
      "burnfrom",
      "owner",
      "transferownership",
      "renounceownership",
      "pause",
      "unpause",
      "buy",
      "checkout",
    ];
    for (const name of forbidden) {
      expect(fnNames, `Unexpected privileged/disallowed function: ${name}`).to.not.include(name);
    }

    const payableFns = token.interface.fragments.filter(
      (f) => f.type === "function" && f.stateMutability === "payable"
    );
    expect(payableFns.length).to.equal(0);
  });

  it("3. Transfers SST directly from treasury A to recipient B and emits Transfer event", async function () {
    const { token, treasuryA, delegateB } = await deployFixture();
    const amount = ethers.parseUnits("100", 18);

    await expect(token.connect(treasuryA).transfer(delegateB.address, amount))
      .to.emit(token, "Transfer")
      .withArgs(treasuryA.address, delegateB.address, amount);

    expect(await token.balanceOf(treasuryA.address)).to.equal(
      ethers.parseUnits("999900", 18)
    );
    expect(await token.balanceOf(delegateB.address)).to.equal(amount);
    expect(await token.totalSupply()).to.equal(EXPECTED_SUPPLY);
  });

  it("4. Approves spender allowance without changing balances and emits Approval event", async function () {
    const { token, treasuryA, delegateB } = await deployFixture();
    const allowanceAmount = ethers.parseUnits("50", 18);

    await expect(token.connect(treasuryA).approve(delegateB.address, allowanceAmount))
      .to.emit(token, "Approval")
      .withArgs(treasuryA.address, delegateB.address, allowanceAmount);

    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(
      allowanceAmount
    );
    expect(await token.balanceOf(treasuryA.address)).to.equal(EXPECTED_SUPPLY);
    expect(await token.balanceOf(delegateB.address)).to.equal(0n);
  });

  it("5. Executes delegated transferFrom within approved allowance and decrements allowance", async function () {
    const { token, treasuryA, delegateB, recipientC } = await deployFixture();
    await token.connect(treasuryA).transfer(delegateB.address, ethers.parseUnits("100", 18));
    await token.connect(treasuryA).approve(delegateB.address, ethers.parseUnits("50", 18));

    const delegatedAmount = ethers.parseUnits("30", 18);
    await expect(
      token.connect(delegateB).transferFrom(treasuryA.address, recipientC.address, delegatedAmount)
    )
      .to.emit(token, "Transfer")
      .withArgs(treasuryA.address, recipientC.address, delegatedAmount);

    expect(await token.balanceOf(treasuryA.address)).to.equal(ethers.parseUnits("999870", 18));
    expect(await token.balanceOf(delegateB.address)).to.equal(ethers.parseUnits("100", 18));
    expect(await token.balanceOf(recipientC.address)).to.equal(ethers.parseUnits("30", 18));
    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(
      ethers.parseUnits("20", 18)
    );
  });

  it("6. Rejects direct transfer when sender balance is insufficient", async function () {
    const { token, treasuryA, delegateB, recipientC } = await deployFixture();
    await token.connect(treasuryA).transfer(delegateB.address, ethers.parseUnits("10", 18));

    await expect(
      token.connect(delegateB).transfer(recipientC.address, ethers.parseUnits("11", 18))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
      .withArgs(
        delegateB.address,
        ethers.parseUnits("10", 18),
        ethers.parseUnits("11", 18)
      );

    expect(await token.balanceOf(delegateB.address)).to.equal(ethers.parseUnits("10", 18));
    expect(await token.balanceOf(recipientC.address)).to.equal(0n);
  });

  it("7. Rejects delegated transferFrom exceeding remaining allowance or from unauthorized wallet", async function () {
    const { token, treasuryA, delegateB, recipientC } = await deployFixture();
    await token.connect(treasuryA).approve(delegateB.address, ethers.parseUnits("50", 18));
    await token
      .connect(delegateB)
      .transferFrom(treasuryA.address, recipientC.address, ethers.parseUnits("30", 18));

    // B tries 21 when only 20 remains
    await expect(
      token
        .connect(delegateB)
        .transferFrom(treasuryA.address, recipientC.address, ethers.parseUnits("21", 18))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(
        delegateB.address,
        ethers.parseUnits("20", 18),
        ethers.parseUnits("21", 18)
      );

    // C has 0 allowance and tries 31
    await expect(
      token
        .connect(recipientC)
        .transferFrom(treasuryA.address, delegateB.address, ethers.parseUnits("31", 18))
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(recipientC.address, 0n, ethers.parseUnits("31", 18));

    // Balances and allowance unchanged
    expect(await token.balanceOf(treasuryA.address)).to.equal(ethers.parseUnits("999970", 18));
    expect(await token.balanceOf(recipientC.address)).to.equal(ethers.parseUnits("30", 18));
    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(
      ethers.parseUnits("20", 18)
    );
  });

  it("8. Revokes remaining allowance to zero and blocks subsequent delegated spending", async function () {
    const { token, treasuryA, delegateB, recipientC } = await deployFixture();
    await token.connect(treasuryA).approve(delegateB.address, ethers.parseUnits("50", 18));
    await token
      .connect(delegateB)
      .transferFrom(treasuryA.address, recipientC.address, ethers.parseUnits("30", 18));

    await expect(token.connect(treasuryA).approve(delegateB.address, 0n))
      .to.emit(token, "Approval")
      .withArgs(treasuryA.address, delegateB.address, 0n);

    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(0n);

    await expect(
      token
        .connect(delegateB)
        .transferFrom(treasuryA.address, recipientC.address, ethers.parseUnits("1", 18))
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");

    expect(await token.totalSupply()).to.equal(EXPECTED_SUPPLY);
  });

  it("9. Rejects invalid zero-address receiver and spender operations", async function () {
    const { token, treasuryA, delegateB } = await deployFixture();
    const one = ethers.parseUnits("1", 18);

    await expect(
      token.connect(treasuryA).transfer(ethers.ZeroAddress, one)
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver")
      .withArgs(ethers.ZeroAddress);

    await expect(
      token.connect(treasuryA).approve(ethers.ZeroAddress, one)
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidSpender")
      .withArgs(ethers.ZeroAddress);

    await token.connect(treasuryA).approve(delegateB.address, one);
    await expect(
      token.connect(delegateB).transferFrom(treasuryA.address, ethers.ZeroAddress, one)
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver")
      .withArgs(ethers.ZeroAddress);
  });

  it("10. Passes the complete Section 7 acceptance sequence end-to-end", async function () {
    const { token, treasuryA, delegateB, recipientC } = await deployFixture();

    // Initial state
    expect(await token.balanceOf(treasuryA.address)).to.equal(ethers.parseUnits("1000000", 18));
    expect(await token.balanceOf(delegateB.address)).to.equal(0n);
    expect(await token.balanceOf(recipientC.address)).to.equal(0n);

    // A transfers 100 to B
    await token.connect(treasuryA).transfer(delegateB.address, ethers.parseUnits("100", 18));
    expect(await token.balanceOf(treasuryA.address)).to.equal(ethers.parseUnits("999900", 18));
    expect(await token.balanceOf(delegateB.address)).to.equal(ethers.parseUnits("100", 18));

    // A grants B allowance of 50
    await token.connect(treasuryA).approve(delegateB.address, ethers.parseUnits("50", 18));
    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(
      ethers.parseUnits("50", 18)
    );

    // B sends 30 from A to C
    await token
      .connect(delegateB)
      .transferFrom(treasuryA.address, recipientC.address, ethers.parseUnits("30", 18));
    expect(await token.balanceOf(treasuryA.address)).to.equal(ethers.parseUnits("999870", 18));
    expect(await token.balanceOf(delegateB.address)).to.equal(ethers.parseUnits("100", 18));
    expect(await token.balanceOf(recipientC.address)).to.equal(ethers.parseUnits("30", 18));
    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(
      ethers.parseUnits("20", 18)
    );

    // B tries 21 more; C tries to send 31 -> both rejected
    await expect(
      token
        .connect(delegateB)
        .transferFrom(treasuryA.address, recipientC.address, ethers.parseUnits("21", 18))
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");
    await expect(
      token
        .connect(recipientC)
        .transferFrom(treasuryA.address, delegateB.address, ethers.parseUnits("31", 18))
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");

    // Balances & allowance unchanged after reverts
    expect(await token.balanceOf(treasuryA.address)).to.equal(ethers.parseUnits("999870", 18));
    expect(await token.balanceOf(delegateB.address)).to.equal(ethers.parseUnits("100", 18));
    expect(await token.balanceOf(recipientC.address)).to.equal(ethers.parseUnits("30", 18));
    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(
      ethers.parseUnits("20", 18)
    );

    // A revokes remaining allowance
    await token.connect(treasuryA).approve(delegateB.address, 0n);
    expect(await token.allowance(treasuryA.address, delegateB.address)).to.equal(0n);
    expect(await token.totalSupply()).to.equal(EXPECTED_SUPPLY);
  });

  it("11. Supports 10 SST milestone award transfer while keeping supply fixed", async function () {
    const { token, treasuryA, delegateB } = await deployFixture();
    const reward = ethers.parseUnits("10", 18);

    const beforeB = await token.balanceOf(delegateB.address);
    await token.connect(treasuryA).transfer(delegateB.address, reward);
    const afterB = await token.balanceOf(delegateB.address);

    expect(afterB - beforeB).to.equal(reward);
    expect(await token.totalSupply()).to.equal(EXPECTED_SUPPLY);
  });

  it("12. Preserves exact 18-decimal precision for fractional token transfers", async function () {
    const { token, treasuryA, delegateB } = await deployFixture();
    const fractional = ethers.parseUnits("12.345678901234567891", 18);

    await token.connect(treasuryA).transfer(delegateB.address, fractional);
    expect(await token.balanceOf(delegateB.address)).to.equal(fractional);
    expect(await token.balanceOf(treasuryA.address)).to.equal(EXPECTED_SUPPLY - fractional);
  });
});
