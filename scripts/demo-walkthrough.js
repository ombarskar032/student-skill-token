const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

function fmtSST(value) {
  return hre.ethers.formatUnits(value, 18);
}

function toSST(whole) {
  return hre.ethers.parseUnits(String(whole), 18);
}

async function snapshot(token, a, b, c) {
  const [balA, balB, balC, allowAB, allowAC, supply] = await Promise.all([
    token.balanceOf(a.address),
    token.balanceOf(b.address),
    token.balanceOf(c.address),
    token.allowance(a.address, b.address),
    token.allowance(a.address, c.address),
    token.totalSupply(),
  ]);
  return {
    A: fmtSST(balA),
    B: fmtSST(balB),
    C: fmtSST(balC),
    allowanceAB: fmtSST(allowAB),
    allowanceAC: fmtSST(allowAC),
    totalSupply: fmtSST(supply),
  };
}

async function recordTx(label, estimateFn, sendFn, token, a, b, c) {
  const before = await snapshot(token, a, b, c);
  const gasEstimate = await estimateFn();
  const tx = await sendFn();
  const receipt = await tx.wait();
  const gasPrice = receipt.gasPrice ?? 0n;
  const actualFeeWei = receipt.gasUsed * gasPrice;
  const after = await snapshot(token, a, b, c);

  return {
    label,
    status: "confirmed",
    txHash: tx.hash,
    blockNumber: receipt.blockNumber,
    gasEstimate: gasEstimate.toString(),
    gasUsed: receipt.gasUsed.toString(),
    gasPriceWei: gasPrice.toString(),
    actualFeeWei: actualFeeWei.toString(),
    actualFeeEth: hre.ethers.formatEther(actualFeeWei),
    before,
    after,
  };
}

async function recordRejected(label, fn, token, a, b, c) {
  const before = await snapshot(token, a, b, c);
  let reason = "Unknown revert";
  try {
    await fn();
    throw new Error(`Expected rejection for "${label}", but call succeeded!`);
  } catch (err) {
    reason = err.shortMessage || err.reason || err.message;
  }
  const after = await snapshot(token, a, b, c);
  return {
    label,
    status: "rejected",
    reason,
    before,
    after,
    stateUnchanged: JSON.stringify(before) === JSON.stringify(after),
  };
}

async function main() {
  const [A, B, C] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();
  const chainId = Number(network.chainId);

  const evidence = {
    generatedAt: new Date().toISOString(),
    network: hre.network.name,
    chainId,
    nodeVersion: process.version,
    accounts: {
      A_treasury: A.address,
      B_recipientDelegate: B.address,
      C_secondRecipient: C.address,
    },
    deployment: null,
    steps: [],
    groupFeature: {},
  };

  console.log("=== SST Section 7 Acceptance Walkthrough (Local Hardhat) ===");
  console.log(`Chain ID: ${chainId} | Node: ${process.version}`);
  console.log(`A (Treasury):           ${A.address}`);
  console.log(`B (Recipient/Delegate): ${B.address}`);
  console.log(`C (Second Recipient):   ${C.address}\n`);

  // 1. Deploy
  const Factory = await hre.ethers.getContractFactory("StudentSkillToken");
  const deployTxReq = await Factory.getDeployTransaction();
  const deployGasEst = await hre.ethers.provider.estimateGas({
    ...deployTxReq,
    from: A.address,
  });
  const token = await Factory.connect(A).deploy();
  const deployTx = token.deploymentTransaction();
  const deployReceipt = await deployTx.wait();
  const contractAddress = await token.getAddress();
  const deployGasPrice = deployReceipt.gasPrice ?? 0n;
  const deployFeeWei = deployReceipt.gasUsed * deployGasPrice;

  const initialSnap = await snapshot(token, A, B, C);
  evidence.deployment = {
    contractAddress,
    name: await token.name(),
    symbol: await token.symbol(),
    decimals: Number(await token.decimals()),
    totalSupply: fmtSST(await token.totalSupply()),
    txHash: deployTx.hash,
    blockNumber: deployReceipt.blockNumber,
    gasEstimate: deployGasEst.toString(),
    gasUsed: deployReceipt.gasUsed.toString(),
    gasPriceWei: deployGasPrice.toString(),
    actualFeeWei: deployFeeWei.toString(),
    actualFeeEth: hre.ethers.formatEther(deployFeeWei),
    initialBalances: initialSnap,
  };
  console.log("1. Initial Deployment:", contractAddress, "| block", deployReceipt.blockNumber);
  console.log("   Balances:", initialSnap);

  // 2. A transfers 100 to B
  const s2 = await recordTx(
    "A transfers 100 SST to B",
    () => token.connect(A).transfer.estimateGas(B.address, toSST(100)),
    () => token.connect(A).transfer(B.address, toSST(100)),
    token, A, B, C
  );
  evidence.steps.push(s2);
  console.log("2.", s2.label, "-> tx:", s2.txHash, "| after:", s2.after);

  // 3. A grants B allowance of 50
  const s3 = await recordTx(
    "A grants B allowance of 50 SST",
    () => token.connect(A).approve.estimateGas(B.address, toSST(50)),
    () => token.connect(A).approve(B.address, toSST(50)),
    token, A, B, C
  );
  evidence.steps.push(s3);
  console.log("3.", s3.label, "-> tx:", s3.txHash, "| after:", s3.after);

  // 4. B sends 30 from A to C
  const s4 = await recordTx(
    "B sends 30 SST from A to C (transferFrom)",
    () => token.connect(B).transferFrom.estimateGas(A.address, C.address, toSST(30)),
    () => token.connect(B).transferFrom(A.address, C.address, toSST(30)),
    token, A, B, C
  );
  evidence.steps.push(s4);
  console.log("4.", s4.label, "-> tx:", s4.txHash, "| after:", s4.after);

  // 5a. B tries 21 more (rejected)
  const s5a = await recordRejected(
    "B tries transferFrom(A, C, 21) exceeding remaining 20 allowance",
    () => token.connect(B).transferFrom(A.address, C.address, toSST(21)),
    token, A, B, C
  );
  evidence.steps.push(s5a);
  console.log("5a.", s5a.label, "-> REJECTED:", s5a.reason, "| unchanged:", s5a.stateUnchanged);

  // 5b. C tries to send 31 (rejected)
  const s5b = await recordRejected(
    "C tries transferFrom(A, B, 31) with 0 allowance",
    () => token.connect(C).transferFrom(A.address, B.address, toSST(31)),
    token, A, B, C
  );
  evidence.steps.push(s5b);
  console.log("5b.", s5b.label, "-> REJECTED:", s5b.reason, "| unchanged:", s5b.stateUnchanged);

  // 6. A revokes remaining allowance
  const s6 = await recordTx(
    "A revokes remaining allowance for B (approve 0)",
    () => token.connect(A).approve.estimateGas(B.address, 0n),
    () => token.connect(A).approve(B.address, 0n),
    token, A, B, C
  );
  evidence.steps.push(s6);
  console.log("6.", s6.label, "-> tx:", s6.txHash, "| after:", s6.after);

  // 7. Separate group-feature test: Confirm 10 SST award ("Practice") & cancel "Mentoring"
  const gfAward = await recordTx(
    "Group Feature Milestone Confirmed: Practice (+10 SST to B)",
    () => token.connect(A).transfer.estimateGas(B.address, toSST(10)),
    () => token.connect(A).transfer(B.address, toSST(10)),
    token, A, B, C
  );
  const beforeCancel = await snapshot(token, A, B, C);
  // Cancel means UI discards pending award without sending any transaction
  const afterCancel = await snapshot(token, A, B, C);

  evidence.groupFeature = {
    confirmedMilestone: {
      milestone: "Practice",
      proposedRewardSST: "10",
      recipient: B.address,
      ...gfAward,
    },
    cancelledMilestone: {
      milestone: "Mentoring",
      proposedRewardSST: "10",
      recipient: C.address,
      status: "cancelled_client_side",
      transactionSent: false,
      before: beforeCancel,
      after: afterCancel,
      stateUnchanged: JSON.stringify(beforeCancel) === JSON.stringify(afterCancel),
    },
  };

  console.log("\n7a. Group Feature Confirmed (Practice, 10 SST -> B):", gfAward.txHash, "| B:", gfAward.before.B, "->", gfAward.after.B);
  console.log("7b. Group Feature Cancelled (Mentoring, 10 SST -> C): No tx sent | unchanged:", evidence.groupFeature.cancelledMilestone.stateUnchanged);

  const outPath = path.join(__dirname, "..", "docs", "EVIDENCE_DATA.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2) + "\n", "utf8");
  console.log("\nSaved authentic walkthrough evidence to docs/EVIDENCE_DATA.json");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
