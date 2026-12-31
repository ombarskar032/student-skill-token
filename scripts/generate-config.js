const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const artifactPath = path.join(
  rootDir,
  "artifacts",
  "contracts",
  "StudentSkillToken.sol",
  "StudentSkillToken.json"
);
const deploymentsPath = path.join(rootDir, "deployments", "deployments.json");
const frontendConfigDir = path.join(rootDir, "frontend", "config");
const jsonOutPath = path.join(frontendConfigDir, "contract-config.json");
const jsOutPath = path.join(frontendConfigDir, "contract-config.js");

function generateConfig(options = {}) {
  let abi = [];
  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    abi = artifact.abi || [];
  } else if (fs.existsSync(jsonOutPath)) {
    const existing = JSON.parse(fs.readFileSync(jsonOutPath, "utf8"));
    abi = existing.abi || [];
    console.warn("Artifact not found; reusing ABI from existing contract-config.json.");
  } else {
    throw new Error(
      `Compiled artifact not found at ${artifactPath}. Run 'npm run compile' first.`
    );
  }

  let deployments = {
    defaultChainId: "31337",
    networks: {
      "31337": {
        name: "Hardhat Local",
        chainId: 31337,
        chainIdHex: "0x7a69",
        rpcUrls: ["http://127.0.0.1:8545"],
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        explorerUrl: "",
        contractAddress: "",
        deployer: "",
        transactionHash: "",
        blockNumber: null,
        deployedAt: null,
      },
      "11155111": {
        name: "Ethereum Sepolia",
        chainId: 11155111,
        chainIdHex: "0xaa36a7",
        rpcUrls: ["https://rpc.sepolia.org"],
        nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
        explorerUrl: "https://sepolia.etherscan.io",
        contractAddress: "",
        deployer: "",
        transactionHash: "",
        blockNumber: null,
        deployedAt: null,
      },
    },
  };

  if (fs.existsSync(deploymentsPath)) {
    const saved = JSON.parse(fs.readFileSync(deploymentsPath, "utf8"));
    deployments = {
      defaultChainId: saved.defaultChainId || deployments.defaultChainId,
      networks: {
        ...deployments.networks,
        ...(saved.networks || {}),
      },
    };
  }

  // Optional CLI overrides: --chainId 11155111 --address 0x...
  if (options.chainId && options.address) {
    const key = String(options.chainId);
    deployments.networks[key] = {
      ...(deployments.networks[key] || {
        name: key === "11155111" ? "Ethereum Sepolia" : `Chain ${key}`,
        chainId: Number(key),
        chainIdHex: "0x" + Number(key).toString(16),
        rpcUrls: key === "31337" ? ["http://127.0.0.1:8545"] : [],
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        explorerUrl: key === "11155111" ? "https://sepolia.etherscan.io" : "",
      }),
      contractAddress: options.address,
      deployer: options.deployer || deployments.networks[key]?.deployer || "",
      transactionHash: options.txHash || deployments.networks[key]?.transactionHash || "",
      blockNumber: options.blockNumber ?? deployments.networks[key]?.blockNumber ?? null,
      deployedAt: options.deployedAt || new Date().toISOString(),
    };
    deployments.defaultChainId = key;
    fs.mkdirSync(path.dirname(deploymentsPath), { recursive: true });
    fs.writeFileSync(deploymentsPath, JSON.stringify(deployments, null, 2) + "\n", "utf8");
  }

  const publicConfig = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    tokenSpec: {
      name: "Student Skill Token",
      symbol: "SST",
      decimals: 18,
      totalSupplyWhole: "1000000",
    },
    defaultChainId: deployments.defaultChainId,
    networks: deployments.networks,
    abi,
  };

  fs.mkdirSync(frontendConfigDir, { recursive: true });
  fs.writeFileSync(jsonOutPath, JSON.stringify(publicConfig, null, 2) + "\n", "utf8");
  fs.writeFileSync(
    jsOutPath,
    `/* Auto-generated public contract configuration — NO SECRETS */\nwindow.SST_CONTRACT_CONFIG = ${JSON.stringify(
      publicConfig,
      null,
      2
    )};\n`,
    "utf8"
  );

  console.log("Updated public contract configuration:");
  console.log("  -", path.relative(rootDir, jsonOutPath));
  console.log("  -", path.relative(rootDir, jsOutPath));
  return publicConfig;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--chainId" && args[i + 1]) opts.chainId = args[++i];
    if (args[i] === "--address" && args[i + 1]) opts.address = args[++i];
    if (args[i] === "--txHash" && args[i + 1]) opts.txHash = args[++i];
    if (args[i] === "--deployer" && args[i + 1]) opts.deployer = args[++i];
    if (args[i] === "--blockNumber" && args[i + 1]) opts.blockNumber = Number(args[++i]);
  }
  generateConfig(opts);
}

module.exports = { generateConfig };
