require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const rawPrivateKey = process.env.DEPLOYER_PRIVATE_KEY
  ? process.env.DEPLOYER_PRIVATE_KEY.trim()
  : "";

const isValidPrivateKey =
  /^(0x)?[0-9a-fA-F]{64}$/.test(rawPrivateKey) &&
  !rawPrivateKey.includes("YOUR_");

const normalizedPrivateKey = isValidPrivateKey
  ? rawPrivateKey.startsWith("0x")
    ? rawPrivateKey
    : `0x${rawPrivateKey}`
  : null;

const sepoliaRpcUrl = process.env.SEPOLIA_RPC_URL
  ? process.env.SEPOLIA_RPC_URL.trim()
  : "";

const hasValidSepoliaConfig =
  sepoliaRpcUrl.length > 0 &&
  !sepoliaRpcUrl.includes("YOUR_API_KEY") &&
  normalizedPrivateKey !== null;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  defaultNetwork: "hardhat",
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    ...(hasValidSepoliaConfig
      ? {
          sepolia: {
            url: sepoliaRpcUrl,
            chainId: 11155111,
            accounts: [normalizedPrivateKey],
          },
        }
      : {
          sepolia: {
            url: sepoliaRpcUrl || "https://rpc.sepolia.org",
            chainId: 11155111,
            accounts: normalizedPrivateKey ? [normalizedPrivateKey] : [],
          },
        }),
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
