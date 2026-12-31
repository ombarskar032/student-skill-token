const fs = require("fs");
const path = require("path");
const hre = require("hardhat");
const { generateConfig } = require("./generate-config");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const networkInfo = await hre.ethers.provider.getNetwork();
  const chainId = Number(networkInfo.chainId);
  const chainKey = String(chainId);

  console.log("=".repeat(64));
  console.log("Deploying StudentSkillToken (SST)");
  console.log("=".repeat(64));
  console.log(`Network name     : ${hre.network.name}`);
  console.log(`Chain ID         : ${chainId}`);
  console.log(`Deployer address : ${deployer.address}`);

  const ethBalanceBefore = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`Deployer ETH     : ${hre.ethers.formatEther(ethBalanceBefore)} ETH`);

  const TokenFactory = await hre.ethers.getContractFactory("StudentSkillToken");
  const deployTxRequest = await TokenFactory.getDeployTransaction();
  const gasEstimate = await hre.ethers.provider.estimateGas({
    ...deployTxRequest,
    from: deployer.address,
  });

  const feeData = await hre.ethers.provider.getFeeData();
  const token = await TokenFactory.deploy();
  const deployTx = token.deploymentTransaction();
  const receipt = await deployTx.wait();
  const contractAddress = await token.getAddress();

  const effectiveGasPrice = receipt.gasPrice ?? feeData.gasPrice ?? 0n;
  const actualFeeWei = receipt.gasUsed * effectiveGasPrice;

  const [name, symbol, decimals, totalSupply, deployerTokenBalance] =
    await Promise.all([
      token.name(),
      token.symbol(),
      token.decimals(),
      token.totalSupply(),
      token.balanceOf(deployer.address),
    ]);

  console.log("-".repeat(64));
  console.log(`Contract address : ${contractAddress}`);
  console.log(`Token name       : ${name}`);
  console.log(`Token symbol     : ${symbol}`);
  console.log(`Decimals         : ${decimals}`);
  console.log(`Total supply     : ${hre.ethers.formatUnits(totalSupply, decimals)} ${symbol}`);
  console.log(`Deployer balance : ${hre.ethers.formatUnits(deployerTokenBalance, decimals)} ${symbol}`);
  console.log(`Tx hash          : ${deployTx.hash}`);
  console.log(`Block number     : ${receipt.blockNumber}`);
  console.log(`Gas estimate     : ${gasEstimate.toString()}`);
  console.log(`Gas used         : ${receipt.gasUsed.toString()}`);
  console.log(`Gas price (wei)  : ${effectiveGasPrice.toString()}`);
  console.log(`Actual fee (ETH) : ${hre.ethers.formatEther(actualFeeWei)} ETH`);
  console.log("=".repeat(64));

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  const deploymentsPath = path.join(deploymentsDir, "deployments.json");
  fs.mkdirSync(deploymentsDir, { recursive: true });

  let existing = { defaultChainId: chainKey, networks: {} };
  if (fs.existsSync(deploymentsPath)) {
    existing = JSON.parse(fs.readFileSync(deploymentsPath, "utf8"));
  }

  const networkMeta = {
    "31337": {
      name: "Hardhat Local",
      chainId: 31337,
      chainIdHex: "0x7a69",
      rpcUrls: ["http://127.0.0.1:8545"],
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      explorerUrl: "",
    },
    "11155111": {
      name: "Ethereum Sepolia",
      chainId: 11155111,
      chainIdHex: "0xaa36a7",
      rpcUrls: ["https://rpc.sepolia.org"],
      nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
      explorerUrl: "https://sepolia.etherscan.io",
    },
  };

  existing.defaultChainId = chainKey;
  existing.networks[chainKey] = {
    ...(networkMeta[chainKey] || {
      name: hre.network.name,
      chainId,
      chainIdHex: "0x" + chainId.toString(16),
      rpcUrls: [],
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      explorerUrl: "",
    }),
    contractAddress,
    deployer: deployer.address,
    transactionHash: deployTx.hash,
    blockNumber: receipt.blockNumber,
    gasEstimate: gasEstimate.toString(),
    gasUsed: receipt.gasUsed.toString(),
    gasPriceWei: effectiveGasPrice.toString(),
    actualFeeWei: actualFeeWei.toString(),
    actualFeeEth: hre.ethers.formatEther(actualFeeWei),
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync(deploymentsPath, JSON.stringify(existing, null, 2) + "\n", "utf8");
  generateConfig();

  if (chainId === 11155111) {
    console.log(`Explorer tx link : https://sepolia.etherscan.io/tx/${deployTx.hash}`);
    console.log(`Explorer contract: https://sepolia.etherscan.io/address/${contractAddress}`);
  }
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});
