/* Student Skill Token (SST) — Pure Client-Side Web3 Application
 * Requires: bundled ethers.umd.min.js (6.13.5) and public config/contract-config.js
 * NO private keys, seed phrases, or secret RPC credentials are ever used or stored.
 */

(function () {
  "use strict";

  const EXPECTED_TOKEN = {
    name: "Student Skill Token",
    symbol: "SST",
    decimals: 18,
    totalSupplyWhole: "1000000",
  };

  const MILESTONES = [
    {
      id: "practice",
      number: "01",
      label: "Practice",
      title: "Practice Session Milestone",
      defaultReward: "10",
      description:
        "Interface-only sample label for completing a guided lab or practice exercise. Coordinator previews and sends a real ERC-20 transfer.",
      tag: "Practice · Suggested 10 SST",
    },
    {
      id: "project",
      number: "02",
      label: "Project",
      title: "Applied Mini-Project Milestone",
      defaultReward: "25",
      description:
        "Interface-only sample label for submitting a course mini-project prototype. Award is recorded strictly as a token transfer, not a certificate.",
      tag: "Project · Suggested 25 SST",
    },
    {
      id: "mentoring",
      number: "03",
      label: "Mentoring",
      title: "Peer Mentoring Milestone",
      defaultReward: "15",
      description:
        "Interface-only sample label for helping a peer debug code or understand a concept. Confirm to send or cancel with zero on-chain change.",
      tag: "Mentoring · Suggested 15 SST",
    },
  ];

  const STORAGE_KEYS = {
    overrides: "sst_contract_overrides_v1",
    historyPrefix: "sst_history_v1_",
    receiptsPrefix: "sst_receipts_v1_",
  };

  const state = {
    config: window.SST_CONTRACT_CONFIG || null,
    provider: null,
    signer: null,
    readContract: null,
    writeContract: null,
    account: null,
    chainId: null,
    contractAddress: null,
    contractHealthy: false,
    tokenMeta: null,
    connectedBalance: null,
    txInFlight: false,
    selectedMilestoneId: null,
    pathwayDraft: {
      milestoneId: null,
      recipient: "",
      amount: "",
      previewing: false,
      gasEstimate: null,
      learnerBalBefore: null,
    },
    awardTabDraft: null,
    listenersBound: false,
  };

  const $ = (id) => document.getElementById(id);

  // ---------- Utility Helpers ----------
  function shortAddr(addr) {
    if (!addr || addr.length < 10) return addr || "—";
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  }

  function shortHash(hash) {
    if (!hash || hash.length < 14) return hash || "—";
    return `${hash.slice(0, 10)}...${hash.slice(-6)}`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatSST(rawBigInt, decimals = 18) {
    if (rawBigInt === null || rawBigInt === undefined) return "—";
    try {
      const formatted = ethers.formatUnits(rawBigInt, decimals);
      const [intPart, fracPart] = formatted.split(".");
      const intWithCommas = Number(intPart).toLocaleString("en-US");
      if (!fracPart || /^0+$/.test(fracPart)) {
        return `${intWithCommas} SST`;
      }
      const trimmedFrac = fracPart.replace(/0+$/, "").slice(0, 6);
      return `${intWithCommas}.${trimmedFrac} SST`;
    } catch {
      return `${rawBigInt.toString()} raw`;
    }
  }

  function formatSSTPlain(rawBigInt, decimals = 18) {
    if (rawBigInt === null || rawBigInt === undefined) return "0";
    const s = ethers.formatUnits(rawBigInt, decimals);
    if (!s.includes(".")) return s;
    return s.replace(/\.?0+$/, "");
  }

  function getNetworkConfig(chainId) {
    if (!state.config || !state.config.networks || chainId === null) return null;
    return state.config.networks[String(chainId)] || null;
  }

  function getActiveContractAddress(chainId) {
    const overrides = loadJSON(STORAGE_KEYS.overrides, {});
    if (chainId !== null && overrides[String(chainId)]) {
      return overrides[String(chainId)];
    }
    const netCfg = getNetworkConfig(chainId);
    return netCfg && netCfg.contractAddress ? netCfg.contractAddress : "";
  }

  function getExplorerTxUrl(hash, chainId = state.chainId) {
    const netCfg = getNetworkConfig(chainId);
    if (!netCfg || !netCfg.explorerUrl || !hash) return "";
    return `${netCfg.explorerUrl.replace(/\/$/, "")}/tx/${hash}`;
  }

  function getExplorerAddressUrl(addr, chainId = state.chainId) {
    const netCfg = getNetworkConfig(chainId);
    if (!netCfg || !netCfg.explorerUrl || !addr) return "";
    return `${netCfg.explorerUrl.replace(/\/$/, "")}/address/${addr}`;
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function storageScope() {
    const c = state.chainId ?? "none";
    const a = (state.contractAddress || "unconfigured").toLowerCase();
    return `${c}_${a}`;
  }

  function getHistory() {
    return loadJSON(STORAGE_KEYS.historyPrefix + storageScope(), []);
  }

  function pushHistory(entry) {
    const list = getHistory();
    list.unshift({
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      ...entry,
    });
    saveJSON(STORAGE_KEYS.historyPrefix + storageScope(), list.slice(0, 50));
    renderHistory();
  }

  function getReceipts() {
    return loadJSON(STORAGE_KEYS.receiptsPrefix + storageScope(), {});
  }

  function saveReceipt(milestoneId, receiptObj) {
    const map = getReceipts();
    map[milestoneId] = receiptObj;
    saveJSON(STORAGE_KEYS.receiptsPrefix + storageScope(), map);
    renderPathway();
  }

  async function copyText(text, btn) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (btn) {
        const old = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = old; }, 1200);
      }
    } catch {
      window.prompt("Copy value:", text);
    }
  }

  // ---------- Validation ----------
  function validateAddress(value, label = "Address") {
    const trimmed = (value || "").trim();
    if (!trimmed) return { ok: false, error: `${label} is required.` };
    if (!ethers.isAddress(trimmed)) {
      return { ok: false, error: `${label} is not a valid Ethereum address (0x + 40 hex chars).` };
    }
    if (ethers.getAddress(trimmed) === ethers.ZeroAddress) {
      return { ok: false, error: `${label} cannot be the zero address (0x0000...0000).` };
    }
    return { ok: true, value: ethers.getAddress(trimmed) };
  }

  function validateAmount(value, { allowZero = false, label = "Amount" } = {}) {
    const trimmed = (value || "").trim();
    if (!trimmed) return { ok: false, error: `${label} is required.` };
    if (!/^\d+(\.\d+)?$/.test(trimmed)) {
      return { ok: false, error: `${label} must be a positive numeric value (no negatives, spaces, or letters).` };
    }
    const parts = trimmed.split(".");
    if (parts[1] && parts[1].length > 18) {
      return { ok: false, error: `${label} supports at most 18 decimal places.` };
    }
    try {
      const parsed = ethers.parseUnits(trimmed, 18);
      if (!allowZero && parsed <= 0n) {
        return { ok: false, error: `${label} must be greater than 0 SST.` };
      }
      return { ok: true, value: parsed, display: trimmed };
    } catch {
      return { ok: false, error: `${label} could not be parsed as an SST token amount.` };
    }
  }

  function setError(elId, msg) {
    const el = $(elId);
    if (!el) return;
    if (!msg) {
      el.textContent = "";
      el.classList.add("hidden");
    } else {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function parseWalletError(err) {
    if (!err) return "Transaction failed for an unknown reason.";
    const code = err.code ?? err?.info?.error?.code;
    const rawMsg = String(err.shortMessage || err.reason || err.message || "");

    if (code === "ACTION_REJECTED" || code === 4001 || /user rejected|denied transaction/i.test(rawMsg)) {
      return "Wallet signature rejected by user. No transaction was sent and balances are unchanged.";
    }
    if (/ERC20InsufficientBalance|insufficient balance/i.test(rawMsg)) {
      return "Rejected: Insufficient SST balance in the sending wallet.";
    }
    if (/ERC20InsufficientAllowance|insufficient allowance/i.test(rawMsg)) {
      return "Rejected: Requested amount exceeds the approved SST allowance for this spender.";
    }
    if (/ERC20InvalidReceiver/i.test(rawMsg)) {
      return "Rejected: Invalid receiver address (zero address is not allowed).";
    }
    if (/ERC20InvalidSpender/i.test(rawMsg)) {
      return "Rejected: Invalid spender address (zero address is not allowed).";
    }
    if (/insufficient funds for gas/i.test(rawMsg)) {
      return "Insufficient ETH to pay network gas fees.";
    }
    if (err.data && state.readContract) {
      try {
        const decoded = state.readContract.interface.parseError(err.data);
        if (decoded?.name === "ERC20InsufficientBalance") {
          return `Rejected: Insufficient SST balance. Available ${formatSST(decoded.args[1])}, needed ${formatSST(decoded.args[2])}.`;
        }
        if (decoded?.name === "ERC20InsufficientAllowance") {
          return `Rejected: Exceeds approved allowance. Remaining ${formatSST(decoded.args[1])}, requested ${formatSST(decoded.args[2])}.`;
        }
      } catch {
        // Fallback to raw message below
      }
    }
    return rawMsg || "Transaction failed or reverted.";
  }

  function requireReadyForWrite(errorElId) {
    if (state.txInFlight) {
      setError(errorElId, "Another transaction is already pending. Please wait before submitting again.");
      return false;
    }
    if (!state.account || !state.signer) {
      setError(errorElId, "Please connect MetaMask first.");
      return false;
    }
    if (!getNetworkConfig(state.chainId)) {
      setError(errorElId, `Unsupported network (chain ID ${state.chainId}). Switch to Hardhat Local (31337) or Ethereum Sepolia (11155111).`);
      return false;
    }
    if (!state.contractHealthy || !state.writeContract) {
      setError(errorElId, "StudentSkillToken contract is not verified on this network. Check contract configuration notice above.");
      return false;
    }
    return true;
  }

  // ---------- UI Status Banners ----------
  function showBanner(title, message, { isError = false, actionsHtml = "" } = {}) {
    $("healthBannerTitle").textContent = title;
    $("healthBannerMessage").textContent = message;
    $("healthBannerActions").innerHTML = actionsHtml;
    $("healthBanner").classList.toggle("is-error", isError);
    $("healthBanner").classList.remove("hidden");
  }

  function hideBanner() {
    $("healthBanner").classList.add("hidden");
    $("healthBannerActions").innerHTML = "";
  }

  function showTxStatus(kind, title, message, details = null) {
    const card = $("txStatusCard");
    const badge = $("txStatusBadge");
    card.classList.remove("hidden", "state-pending", "state-confirmed", "state-rejected", "state-error", "state-cancelled");
    badge.classList.remove("pill-pending", "pill-confirmed", "pill-rejected", "pill-error", "pill-cancelled");

    card.classList.add(`state-${kind}`);
    badge.classList.add(`pill-${kind}`);
    badge.textContent = kind.toUpperCase();
    $("txStatusTitle").textContent = title;
    $("txStatusMessage").textContent = message;

    const grid = $("txStatusDetails");
    if (!details || Object.keys(details).length === 0) {
      grid.classList.add("hidden");
      grid.innerHTML = "";
    } else {
      grid.classList.remove("hidden");
      grid.innerHTML = Object.entries(details)
        .map(([k, v]) => `<div class="tx-detail-item"><span>${escapeHtml(k)}</span><strong>${v}</strong></div>`)
        .join("");
    }
  }

  function setBusy(isBusy) {
    state.txInFlight = isBusy;
    const ids = [
      "confirmAwardBtn",
      "transferSubmitBtn",
      "approveSubmitBtn",
      "revokeQuickBtn",
      "tfSubmitBtn",
      "previewAwardBtn",
    ];
    for (const id of ids) {
      const el = $(id);
      if (el) el.disabled = isBusy;
    }
    document.querySelectorAll("[data-pathway-confirm]").forEach((b) => {
      b.disabled = isBusy;
    });
  }

  // ---------- Config & Contract Loading ----------
  async function loadPublicConfig() {
    if (window.SST_CONTRACT_CONFIG && Array.isArray(window.SST_CONTRACT_CONFIG.abi)) {
      state.config = window.SST_CONTRACT_CONFIG;
      return;
    }
    try {
      const res = await fetch("./config/contract-config.json", { cache: "no-store" });
      if (res.ok) {
        state.config = await res.json();
      }
    } catch {
      // Keep fallback null
    }
  }

  async function refreshContractAndDashboard() {
    const kpiNameSymbol = $("kpiNameSymbol");
    const kpiDecimals = $("kpiDecimals");
    const kpiSupply = $("kpiSupply");
    const kpiMyBalance = $("kpiMyBalance");
    const kpiMyAddressHint = $("kpiMyAddressHint");
    const kpiContract = $("kpiContract");
    const contractExplorer = $("contractExplorerLink");

    if (!state.provider || state.chainId === null) {
      // Show default configured contract metadata placeholder
      const defaultNet = state.config ? state.config.defaultChainId : "31337";
      const defaultAddr = getActiveContractAddress(defaultNet);
      kpiNameSymbol.textContent = `${EXPECTED_TOKEN.name} (${EXPECTED_TOKEN.symbol})`;
      kpiDecimals.textContent = "Decimals: 18 (connect wallet to verify live)";
      kpiSupply.textContent = "1,000,000 SST";
      kpiMyBalance.textContent = "—";
      kpiMyAddressHint.textContent = "Connect MetaMask to read";
      kpiContract.textContent = defaultAddr ? shortAddr(defaultAddr) : "Not deployed";
      kpiContract.title = defaultAddr || "";
      $("transferAvailBal").textContent = "—";
      contractExplorer.classList.add("hidden");
      renderPathway();
      renderHistory();
      return;
    }

    const netCfg = getNetworkConfig(state.chainId);
    const activeAddr = getActiveContractAddress(state.chainId);
    state.contractAddress = activeAddr;
    state.contractHealthy = false;
    state.readContract = null;
    state.writeContract = null;
    state.tokenMeta = null;
    state.connectedBalance = null;

    if (!netCfg) {
      updateNetworkBadge(`Unsupported (${state.chainId})`, "err");
      $("switchNetworkBtn").classList.remove("hidden");
      showBanner(
        "Unsupported Network Detected",
        `MetaMask is connected to chain ID ${state.chainId}. Please switch to Hardhat Local (31337) or Ethereum Sepolia (11155111).`,
        {
          isError: true,
          actionsHtml: `
            <button class="btn btn-sm btn-outline" type="button" onclick="window.__sstSwitch('31337')">Switch to Hardhat (31337)</button>
            <button class="btn btn-sm btn-cyan" type="button" onclick="window.__sstSwitch('11155111')">Switch to Sepolia (11155111)</button>
          `,
        }
      );
      kpiContract.textContent = "Wrong network";
      kpiMyBalance.textContent = "—";
      $("transferAvailBal").textContent = "—";
      contractExplorer.classList.add("hidden");
      renderPathway();
      renderHistory();
      return;
    }

    updateNetworkBadge(`${netCfg.name} (${netCfg.chainId})`, "ok");
    $("switchNetworkBtn").classList.add("hidden");

    if (!activeAddr || !ethers.isAddress(activeAddr)) {
      kpiContract.textContent = "Not configured";
      showBanner(
        `No Contract Configured for ${netCfg.name}`,
        `Deploy StudentSkillToken to ${netCfg.name} (chain ID ${netCfg.chainId}) and regenerate frontend config, or paste a deployed public contract address in Learner Dashboard → Contract Configuration Override.`,
        { isError: false }
      );
      kpiMyBalance.textContent = "—";
      $("transferAvailBal").textContent = "—";
      contractExplorer.classList.add("hidden");
      renderPathway();
      renderHistory();
      return;
    }

    kpiContract.textContent = shortAddr(activeAddr);
    kpiContract.title = activeAddr;
    $("overrideContractInput").value = activeAddr;

    const expUrl = getExplorerAddressUrl(activeAddr, state.chainId);
    if (expUrl) {
      contractExplorer.href = expUrl;
      contractExplorer.classList.remove("hidden");
    } else {
      contractExplorer.classList.add("hidden");
    }

    try {
      // Stale contract detection: ensure bytecode exists at configured address
      const code = await state.provider.getCode(activeAddr);
      if (!code || code === "0x") {
        showBanner(
          "Stale or Missing Contract Deployment",
          `No smart contract bytecode found at ${activeAddr} on ${netCfg.name} (${netCfg.chainId}). If your local Hardhat node restarted, redeploy and run 'npm run config:sync', or update the address override.`,
          { isError: true }
        );
        kpiMyBalance.textContent = "—";
        $("transferAvailBal").textContent = "—";
        renderPathway();
        renderHistory();
        return;
      }

      const abi = state.config.abi;
      const readC = new ethers.Contract(activeAddr, abi, state.provider);
      const [name, symbol, decimals, totalSupply] = await Promise.all([
        readC.name(),
        readC.symbol(),
        readC.decimals(),
        readC.totalSupply(),
      ]);

      const expectedSupplyWei = ethers.parseUnits(EXPECTED_TOKEN.totalSupplyWhole, Number(decimals));
      const metaMismatch =
        name !== EXPECTED_TOKEN.name ||
        symbol !== EXPECTED_TOKEN.symbol ||
        Number(decimals) !== EXPECTED_TOKEN.decimals ||
        totalSupply !== expectedSupplyWei;

      if (metaMismatch) {
        showBanner(
          "Unexpected Contract Metadata",
          `Contract at ${activeAddr} returned ${name} (${symbol}), decimals=${decimals}, supply=${ethers.formatUnits(totalSupply, decimals)}. Expected Student Skill Token (SST), 18 decimals, 1,000,000 supply.`,
          { isError: true }
        );
      } else {
        hideBanner();
      }

      state.readContract = readC;
      state.writeContract = state.signer ? readC.connect(state.signer) : null;
      state.contractHealthy = !metaMismatch;
      state.tokenMeta = { name, symbol, decimals: Number(decimals), totalSupply };

      kpiNameSymbol.textContent = `${name} (${symbol})`;
      kpiDecimals.textContent = `Decimals: ${decimals} · Live on-chain`;
      kpiSupply.textContent = formatSST(totalSupply, Number(decimals));

      if (state.account) {
        const myBal = await readC.balanceOf(state.account);
        state.connectedBalance = myBal;
        kpiMyBalance.textContent = formatSST(myBal, Number(decimals));
        kpiMyAddressHint.textContent = shortAddr(state.account);
        $("transferAvailBal").textContent = formatSST(myBal, Number(decimals));

        const sharePct =
          totalSupply > 0n ? Number((myBal * 10000n) / totalSupply) / 100 : 0;
        $("shareBarFill").style.width = `${Math.min(100, Math.max(0, sharePct))}%`;
        $("shareConnectedPct").textContent = `${sharePct.toFixed(2)}%`;
        $("shareOthersPct").textContent = `${(100 - sharePct).toFixed(2)}%`;
      }
    } catch (err) {
      showBanner(
        "Failed to Read Contract",
        `Could not read token data at ${activeAddr} on chain ${state.chainId}. ${parseWalletError(err)}`,
        { isError: true }
      );
    }

    renderPathway();
    renderHistory();
  }

  function updateNetworkBadge(text, variant = "muted") {
    const badge = $("networkBadge");
    badge.classList.remove("chip-ok", "chip-warn", "chip-err", "chip-muted");
    badge.classList.add(variant === "ok" ? "chip-ok" : variant === "warn" ? "chip-warn" : variant === "err" ? "chip-err" : "chip-muted");
    $("networkBadgeText").textContent = text;
  }

  function updateWalletUI() {
    if (state.account) {
      $("connectBtn").classList.add("hidden");
      $("accountChip").classList.remove("hidden");
      $("disconnectBtn").classList.remove("hidden");
      $("accountText").textContent = shortAddr(state.account);
      $("accountText").title = state.account;
    } else {
      $("connectBtn").classList.remove("hidden");
      $("accountChip").classList.add("hidden");
      $("disconnectBtn").classList.add("hidden");
      $("switchNetworkBtn").classList.add("hidden");
      updateNetworkBadge("Not Connected", "muted");
    }
  }

  // ---------- Wallet Connection & Switching ----------
  async function connectWallet() {
    if (!window.ethereum) {
      showBanner(
        "MetaMask Not Found",
        "Install the MetaMask browser extension to connect your wallet and interact with Student Skill Token.",
        {
          isError: true,
          actionsHtml: `<a class="btn btn-sm btn-cyan" href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer">Get MetaMask ↗</a>`,
        }
      );
      return;
    }

    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      if (!accounts || accounts.length === 0) {
        showBanner("Connection Cancelled", "No MetaMask account was selected.", { isError: false });
        return;
      }
      await syncProviderAndAccount(accounts[0]);
      bindProviderListeners();
    } catch (err) {
      showTxStatus("rejected", "Wallet Connection Rejected", parseWalletError(err));
    }
  }

  async function syncProviderAndAccount(selectedAccount) {
    state.provider = new ethers.BrowserProvider(window.ethereum);
    const network = await state.provider.getNetwork();
    state.chainId = Number(network.chainId);
    state.account = selectedAccount ? ethers.getAddress(selectedAccount) : null;
    state.signer = state.account ? await state.provider.getSigner() : null;

    // Clear stale previews when account or network changes
    clearAllDrafts();
    updateWalletUI();
    await refreshContractAndDashboard();
  }

  function disconnectWallet() {
    state.provider = null;
    state.signer = null;
    state.readContract = null;
    state.writeContract = null;
    state.account = null;
    state.chainId = null;
    state.contractHealthy = false;
    state.tokenMeta = null;
    state.connectedBalance = null;
    clearAllDrafts();
    updateWalletUI();
    hideBanner();
    $("txStatusCard").classList.add("hidden");
    $("lookupResult").classList.add("hidden");
    $("allowanceResult").classList.add("hidden");
    $("shareBarFill").style.width = "0%";
    $("shareConnectedPct").textContent = "0%";
    $("shareOthersPct").textContent = "100%";
    refreshContractAndDashboard();
  }

  function clearAllDrafts() {
    state.pathwayDraft = {
      milestoneId: null,
      recipient: "",
      amount: "",
      previewing: false,
      gasEstimate: null,
      learnerBalBefore: null,
    };
    state.awardTabDraft = null;
    $("awardPreviewBox").classList.add("hidden");
  }

  function bindProviderListeners() {
    if (state.listenersBound || !window.ethereum || !window.ethereum.on) return;
    state.listenersBound = true;

    window.ethereum.on("accountsChanged", async (accounts) => {
      if (!accounts || accounts.length === 0) {
        disconnectWallet();
        showBanner("Wallet Disconnected", "No account is currently connected in MetaMask.");
        return;
      }
      await syncProviderAndAccount(accounts[0]);
      showTxStatus("cancelled", "Account Changed", `Switched active wallet to ${shortAddr(accounts[0])}. Balances and previews were refreshed.`);
    });

    window.ethereum.on("chainChanged", async () => {
      if (!state.account && window.ethereum.selectedAddress) {
        await syncProviderAndAccount(window.ethereum.selectedAddress);
      } else if (state.account) {
        await syncProviderAndAccount(state.account);
      }
      showTxStatus("cancelled", "Network Changed", `Detected network switch to chain ID ${state.chainId}. Contract state refreshed.`);
    });
  }

  async function switchNetwork(targetChainId) {
    if (!window.ethereum) return;
    const netCfg = getNetworkConfig(targetChainId);
    if (!netCfg) return;
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: netCfg.chainIdHex }],
      });
    } catch (err) {
      if (err.code === 4902) {
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: netCfg.chainIdHex,
                chainName: netCfg.name,
                rpcUrls: netCfg.rpcUrls,
                nativeCurrency: netCfg.nativeCurrency,
                blockExplorerUrls: netCfg.explorerUrl ? [netCfg.explorerUrl] : [],
              },
            ],
          });
        } catch (addErr) {
          showTxStatus("error", "Could Not Add Network", parseWalletError(addErr));
        }
      } else {
        showTxStatus("rejected", "Network Switch Rejected", parseWalletError(err));
      }
    }
  }
  window.__sstSwitch = switchNetwork;

  // ---------- Transaction Execution Helper ----------
  async function executeWrite({
    actionLabel,
    historyLabel,
    amountDisplay,
    estimateFn,
    sendFn,
    errorElId,
    onSuccess,
  }) {
    setError(errorElId, "");
    if (!requireReadyForWrite(errorElId)) return null;

    setBusy(true);
    let gasEstimate = null;
    try {
      gasEstimate = await estimateFn();
    } catch (estErr) {
      const msg = parseWalletError(estErr);
      setError(errorElId, msg);
      showTxStatus("rejected", `${actionLabel} Rejected`, msg);
      pushHistory({
        label: historyLabel,
        status: "rejected",
        amount: amountDisplay || "—",
        txHash: "",
        gasInfo: msg,
      });
      setBusy(false);
      return null;
    }

    showTxStatus(
      "pending",
      `Awaiting Wallet Confirmation`,
      `Confirm "${actionLabel}" in MetaMask. Estimated gas: ${gasEstimate.toString()} units.`
    );

    try {
      const tx = await sendFn();
      showTxStatus(
        "pending",
        `Transaction Submitted`,
        `Waiting for block confirmation for "${actionLabel}"...`,
        {
          "Transaction Hash": escapeHtml(tx.hash),
          "Gas Estimate": gasEstimate.toString(),
        }
      );

      const receipt = await tx.wait();
      const gasPrice = receipt.gasPrice ?? 0n;
      const actualFeeWei = receipt.gasUsed * gasPrice;
      const actualFeeEth = ethers.formatEther(actualFeeWei);
      const expUrl = getExplorerTxUrl(tx.hash);

      const details = {
        "Transaction Hash": expUrl
          ? `<a href="${escapeHtml(expUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(tx.hash)} ↗</a>`
          : escapeHtml(tx.hash),
        "Block Number": String(receipt.blockNumber),
        "Gas Estimate": gasEstimate.toString(),
        "Actual Gas Used": receipt.gasUsed.toString(),
        "Actual Fee": `${actualFeeEth} ETH (${actualFeeWei.toString()} wei)`,
        "Chain ID": String(state.chainId),
      };

      showTxStatus("confirmed", `${actionLabel} Confirmed`, `State refreshed from on-chain ledger.`, details);

      pushHistory({
        label: historyLabel,
        status: "confirmed",
        amount: amountDisplay || "—",
        txHash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasInfo: `${receipt.gasUsed.toString()} gas (${Number(actualFeeEth).toFixed(6)} ETH)`,
      });

      await refreshContractAndDashboard();

      const resultObj = {
        txHash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasEstimate: gasEstimate.toString(),
        gasUsed: receipt.gasUsed.toString(),
        actualFeeWei: actualFeeWei.toString(),
        actualFeeEth,
        explorerUrl: expUrl,
        timestamp: new Date().toLocaleString(),
      };
      if (onSuccess) await onSuccess(resultObj);
      setBusy(false);
      return resultObj;
    } catch (err) {
      const msg = parseWalletError(err);
      const isRejected = /rejected by user/i.test(msg);
      setError(errorElId, msg);
      showTxStatus(isRejected ? "rejected" : "error", `${actionLabel} Failed`, msg);
      pushHistory({
        label: historyLabel,
        status: isRejected ? "rejected" : "error",
        amount: amountDisplay || "—",
        txHash: "",
        gasInfo: msg,
      });
      setBusy(false);
      return null;
    }
  }

  // ---------- Group-Specific Feature: Skill Pathway ----------
  function renderPathway() {
    const listEl = $("pathwayList");
    const receipts = getReceipts();

    // Update progress visual (strictly token transfer receipts!)
    let confirmedCount = 0;
    let totalAwardedWei = 0n;
    for (const m of MILESTONES) {
      const r = receipts[m.id];
      if (r && r.status === "confirmed") {
        confirmedCount += 1;
        if (r.amountWei) {
          try { totalAwardedWei += BigInt(r.amountWei); } catch {}
        }
      }
    }
    const pct = Math.round((confirmedCount / MILESTONES.length) * 100);
    $("pathwayProgressCount").textContent = `${confirmedCount} / ${MILESTONES.length} milestones with receipts`;
    $("pathwayTotalAwarded").textContent = `${formatSSTPlain(totalAwardedWei)} SST transferred via pathway`;
    $("pathwayProgressFill").style.width = `${pct}%`;
    $("pathwayProgressBar").setAttribute("aria-valuenow", String(pct));

    listEl.innerHTML = MILESTONES.map((m) => {
      const isSelected = state.selectedMilestoneId === m.id;
      const isDrafting = state.pathwayDraft.milestoneId === m.id;
      const receipt = receipts[m.id];

      let rowClass = "milestone-row";
      if (isSelected || isDrafting) rowClass += " selected";
      if (receipt && receipt.status === "confirmed") rowClass += " has-receipt";

      let sideClass = "milestone-side";
      let sideHtml = "";

      if (isDrafting && state.pathwayDraft.previewing) {
        sideClass += " preview-active";
        sideHtml = `
          <div class="side-title">
            <span>Award Preview (Confirm or Cancel)</span>
            <span class="status-pill pill-pending">Preview</span>
          </div>
          <dl class="receipt-kv">
            <dt>Milestone Label</dt><dd>${escapeHtml(m.label)} (interface-only)</dd>
            <dt>Learner Wallet</dt><dd class="mono">${escapeHtml(state.pathwayDraft.recipient)}</dd>
            <dt>Proposed Reward</dt><dd class="mono highlight-cyan">${escapeHtml(state.pathwayDraft.amount)} SST</dd>
            <dt>Learner Balance</dt><dd class="mono">${escapeHtml(state.pathwayDraft.learnerBalBefore || "—")}</dd>
            <dt>Gas Estimate</dt><dd class="mono">${escapeHtml(state.pathwayDraft.gasEstimate || "Pending wallet")}</dd>
          </dl>
          <div id="pathwayInlineErr" class="form-error hidden" role="alert"></div>
          <div class="btn-row">
            <button class="btn btn-cyan btn-sm" type="button" data-pathway-confirm="${m.id}" ${state.txInFlight ? "disabled" : ""}>Confirm &amp; Send ${escapeHtml(state.pathwayDraft.amount)} SST</button>
            <button class="btn btn-outline btn-sm" type="button" data-pathway-cancel="${m.id}">Cancel (No Transfer)</button>
          </div>
        `;
      } else if (isDrafting && !state.pathwayDraft.previewing) {
        sideClass += " preview-active";
        sideHtml = `
          <div class="side-title">
            <span>Prepare ${escapeHtml(m.label)} Award</span>
            <button class="link-btn" type="button" data-pathway-close="${m.id}">Close</button>
          </div>
          <div class="inline-form-grid">
            <input type="text" id="pwRec_${m.id}" placeholder="Learner wallet (0x...)" value="${escapeHtml(state.pathwayDraft.recipient)}" spellcheck="false" />
            <input type="text" id="pwAmt_${m.id}" placeholder="SST" inputmode="decimal" value="${escapeHtml(state.pathwayDraft.amount || m.defaultReward)}" />
          </div>
          <div id="pathwayInlineErr" class="form-error hidden" role="alert"></div>
          <div class="btn-row">
            <button class="btn btn-primary btn-sm" type="button" data-pathway-preview="${m.id}">Preview Award</button>
            <button class="btn btn-outline btn-sm" type="button" data-pathway-cancel="${m.id}">Cancel</button>
          </div>
        `;
      } else if (receipt && receipt.status === "confirmed") {
        sideClass += " receipt-live";
        sideHtml = `
          <div class="side-title">
            <span>Confirmed Award Receipt</span>
            <span class="status-pill pill-confirmed">Confirmed</span>
          </div>
          <dl class="receipt-kv">
            <dt>Milestone Label</dt><dd>${escapeHtml(m.label)} (interface-only)</dd>
            <dt>Recipient</dt><dd class="mono">${escapeHtml(shortAddr(receipt.recipient))}</dd>
            <dt>Reward Sent</dt><dd class="mono highlight-cyan">${escapeHtml(receipt.amount)} SST</dd>
            <dt>Balance Change</dt><dd class="mono">${escapeHtml(receipt.beforeBal)} → ${escapeHtml(receipt.afterBal)}</dd>
            <dt>Tx Hash</dt><dd class="mono">${receipt.explorerUrl ? `<a href="${escapeHtml(receipt.explorerUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortHash(receipt.txHash))} ↗</a>` : escapeHtml(shortHash(receipt.txHash))}</dd>
            <dt>Block / Gas</dt><dd class="mono">#${escapeHtml(receipt.blockNumber)} · ${escapeHtml(receipt.gasUsed)} gas</dd>
            <dt>Actual Fee</dt><dd class="mono">${escapeHtml(receipt.actualFeeEth)} ETH</dd>
            <dt>Recorded</dt><dd>${escapeHtml(receipt.timestamp)}</dd>
          </dl>
        `;
      } else if (receipt && receipt.status === "cancelled") {
        sideClass += " receipt-cancelled";
        sideHtml = `
          <div class="side-title">
            <span>Award Cancelled</span>
            <span class="status-pill pill-cancelled">Cancelled</span>
          </div>
          <p class="muted-sm">No transaction was submitted for <strong>${escapeHtml(m.label)}</strong>. Balances and total supply remain unchanged (${escapeHtml(receipt.timestamp)}).</p>
          ${receipt.recipient ? `<p class="muted-xs mono">Discarded preview: ${escapeHtml(receipt.amount || "?")} SST → ${escapeHtml(shortAddr(receipt.recipient))}</p>` : ""}
        `;
      } else {
        sideHtml = `
          <div class="side-title"><span>Milestone Receipt Slot</span></div>
          <p class="muted-sm">No receipt recorded for <strong>${escapeHtml(m.label)}</strong> yet. Click <em>Select Milestone</em> to preview a reward and confirm or cancel.</p>
        `;
      }

      return `
        <article class="${rowClass}" data-milestone-id="${m.id}">
          <div class="milestone-card">
            <div>
              <div class="milestone-top">
                <span class="milestone-index">
                  <span class="milestone-icon">${escapeHtml(m.number)}</span>
                  ${escapeHtml(m.label.toUpperCase())}
                </span>
                <span class="milestone-reward-chip">Default: ${escapeHtml(m.defaultReward)} SST</span>
              </div>
              <h3 class="milestone-title">${escapeHtml(m.title)}</h3>
              <p class="milestone-desc">${escapeHtml(m.description)}</p>
            </div>
            <div>
              <div class="btn-row">
                <button class="btn ${isSelected ? "btn-cyan" : "btn-primary"} btn-sm" type="button" data-pathway-select="${m.id}">
                  ${receipt && receipt.status === "confirmed" ? "Award Again" : "Select Milestone"}
                </button>
                <button class="btn btn-ghost btn-sm" type="button" data-pathway-open-tab="${m.id}">
                  Open in Award Credits
                </button>
              </div>
              <p class="milestone-meta-line">Activity label is UI-only · Token transfer is recorded on-chain</p>
            </div>
          </div>
          <div class="${sideClass}">
            ${sideHtml}
          </div>
        </article>
      `;
    }).join("");

    // Bind dynamic milestone actions
    listEl.querySelectorAll("[data-pathway-select]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.pathwaySelect;
        const m = MILESTONES.find((x) => x.id === id);
        state.selectedMilestoneId = id;
        state.pathwayDraft = {
          milestoneId: id,
          recipient: "",
          amount: m ? m.defaultReward : "10",
          previewing: false,
          gasEstimate: null,
          learnerBalBefore: null,
        };
        renderPathway();
      });
    });

    listEl.querySelectorAll("[data-pathway-open-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.pathwayOpenTab;
        const m = MILESTONES.find((x) => x.id === id);
        $("awardMilestone").value = id;
        $("awardAmount").value = m ? m.defaultReward : "10";
        switchTab("award");
      });
    });

    listEl.querySelectorAll("[data-pathway-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pathwayDraft.milestoneId = null;
        renderPathway();
      });
    });

    listEl.querySelectorAll("[data-pathway-preview]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.pathwayPreview;
        const recVal = $(`pwRec_${id}`)?.value || "";
        const amtVal = $(`pwAmt_${id}`)?.value || "";
        await handlePathwayPreview(id, recVal, amtVal);
      });
    });

    listEl.querySelectorAll("[data-pathway-confirm]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await handlePathwayConfirm();
      });
    });

    listEl.querySelectorAll("[data-pathway-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.pathwayCancel;
        const m = MILESTONES.find((x) => x.id === id);
        const discardedAmt = state.pathwayDraft.amount || ($("pwAmt_" + id)?.value ?? "");
        const discardedRec = state.pathwayDraft.recipient || ($("pwRec_" + id)?.value ?? "");
        state.pathwayDraft = {
          milestoneId: null,
          recipient: "",
          amount: "",
          previewing: false,
          gasEstimate: null,
          learnerBalBefore: null,
        };
        saveReceipt(id, {
          status: "cancelled",
          recipient: discardedRec,
          amount: discardedAmt,
          timestamp: new Date().toLocaleString(),
        });
        pushHistory({
          label: `Milestone Cancelled: ${m ? m.label : id}`,
          status: "cancelled",
          amount: discardedAmt ? `${discardedAmt} SST` : "—",
          txHash: "",
          gasInfo: "Cancelled by coordinator — no transaction sent",
        });
        showTxStatus(
          "cancelled",
          `Award Cancelled (${m ? m.label : id})`,
          "Preview discarded. No transfer transaction was submitted and no balances changed."
        );
      });
    });
  }

  async function handlePathwayPreview(milestoneId, recVal, amtVal) {
    const recCheck = validateAddress(recVal, "Learner wallet");
    if (!recCheck.ok) {
      setError("pathwayInlineErr", recCheck.error);
      return;
    }
    const amtCheck = validateAmount(amtVal, { label: "Reward amount" });
    if (!amtCheck.ok) {
      setError("pathwayInlineErr", amtCheck.error);
      return;
    }
    if (!state.account || !state.contractHealthy || !state.readContract) {
      setError("pathwayInlineErr", "Connect MetaMask to a supported network with a verified SST contract to preview balances and gas.");
      return;
    }

    let learnerBalBefore = "Unavailable";
    let gasEstText = "Estimated on submit";
    try {
      const bal = await state.readContract.balanceOf(recCheck.value);
      learnerBalBefore = formatSST(bal);
      const est = await state.writeContract.transfer.estimateGas(recCheck.value, amtCheck.value);
      gasEstText = `${est.toString()} units`;
    } catch (err) {
      setError("pathwayInlineErr", parseWalletError(err));
      return;
    }

    state.pathwayDraft = {
      milestoneId,
      recipient: recCheck.value,
      amount: amtCheck.display,
      amountWei: amtCheck.value,
      previewing: true,
      gasEstimate: gasEstText,
      learnerBalBefore,
    };
    renderPathway();
  }

  async function handlePathwayConfirm() {
    const draft = state.pathwayDraft;
    if (!draft.milestoneId || !draft.previewing) return;
    const m = MILESTONES.find((x) => x.id === draft.milestoneId);
    const amountWei = draft.amountWei || ethers.parseUnits(draft.amount, 18);

    const beforeBalRaw = await state.readContract.balanceOf(draft.recipient);
    const res = await executeWrite({
      actionLabel: `${m ? m.label : "Milestone"} Award (${draft.amount} SST)`,
      historyLabel: `Milestone Award: ${m ? m.label : draft.milestoneId} → ${shortAddr(draft.recipient)}`,
      amountDisplay: `${draft.amount} SST`,
      estimateFn: () => state.writeContract.transfer.estimateGas(draft.recipient, amountWei),
      sendFn: () => state.writeContract.transfer(draft.recipient, amountWei),
      errorElId: "pathwayInlineErr",
      onSuccess: async (receiptObj) => {
        const afterBalRaw = await state.readContract.balanceOf(draft.recipient);
        state.pathwayDraft = {
          milestoneId: null,
          recipient: "",
          amount: "",
          previewing: false,
          gasEstimate: null,
          learnerBalBefore: null,
        };
        saveReceipt(draft.milestoneId, {
          status: "confirmed",
          recipient: draft.recipient,
          amount: draft.amount,
          amountWei: amountWei.toString(),
          beforeBal: formatSST(beforeBalRaw),
          afterBal: formatSST(afterBalRaw),
          ...receiptObj,
        });
      },
    });
    return res;
  }

  // ---------- History Rendering ----------
  function renderHistory() {
    const tbody = $("activityTableBody");
    const list = getHistory();
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No activity recorded yet in this session.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((item) => {
        const expUrl = item.txHash ? getExplorerTxUrl(item.txHash) : "";
        const hashHtml = item.txHash
          ? expUrl
            ? `<a href="${escapeHtml(expUrl)}" target="_blank" rel="noopener noreferrer" class="mono">${escapeHtml(shortHash(item.txHash))} ↗</a>`
            : `<span class="mono" title="${escapeHtml(item.txHash)}">${escapeHtml(shortHash(item.txHash))}</span>`
          : "—";
        const pillClass =
          item.status === "confirmed"
            ? "pill-confirmed"
            : item.status === "cancelled"
            ? "pill-cancelled"
            : "pill-rejected";
        return `
          <tr>
            <td class="mono">${escapeHtml(item.time)}</td>
            <td>${escapeHtml(item.label)}</td>
            <td><span class="status-pill ${pillClass}">${escapeHtml(item.status)}</span></td>
            <td class="mono">${escapeHtml(item.amount || "—")}</td>
            <td>${hashHtml}${item.blockNumber ? `<div class="muted-xs mono">Block #${escapeHtml(item.blockNumber)}</div>` : ""}</td>
            <td class="muted-xs">${escapeHtml(item.gasInfo || "—")}</td>
          </tr>
        `;
      })
      .join("");
  }

  // ---------- Navigation Tabs ----------
  function switchTab(tabId) {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabId);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabId}`);
    });
  }

  // ---------- Form Event Bindings ----------
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    $("connectBtn").addEventListener("click", connectWallet);
    $("disconnectBtn").addEventListener("click", disconnectWallet);
    $("switchNetworkBtn").addEventListener("click", () => {
      const preferred = state.config?.defaultChainId || "11155111";
      switchNetwork(state.chainId === 31337 ? "11155111" : preferred);
    });
    $("copyAccountBtn").addEventListener("click", () => copyText(state.account, $("copyAccountBtn")));
    $("copyContractBtn").addEventListener("click", () => copyText(state.contractAddress, $("copyContractBtn")));
    $("refreshAllBtn").addEventListener("click", () => refreshContractAndDashboard());
    $("closeTxStatusBtn").addEventListener("click", () => $("txStatusCard").classList.add("hidden"));
    $("clearHistoryBtn").addEventListener("click", () => {
      saveJSON(STORAGE_KEYS.historyPrefix + storageScope(), []);
      renderHistory();
    });

    // Tab 2: Award Credits Preview/Confirm/Cancel
    $("awardForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("awardError", "");
      const mId = $("awardMilestone").value;
      const m = MILESTONES.find((x) => x.id === mId);
      const recCheck = validateAddress($("awardRecipient").value, "Learner wallet");
      if (!recCheck.ok) return setError("awardError", recCheck.error);
      const amtCheck = validateAmount($("awardAmount").value, { label: "Proposed reward" });
      if (!amtCheck.ok) return setError("awardError", amtCheck.error);
      if (!requireReadyForWrite("awardError")) return;

      try {
        const [learnerBal, gasEst] = await Promise.all([
          state.readContract.balanceOf(recCheck.value),
          state.writeContract.transfer.estimateGas(recCheck.value, amtCheck.value),
        ]);
        state.awardTabDraft = {
          milestoneId: mId,
          milestoneLabel: m ? m.label : mId,
          recipient: recCheck.value,
          amount: amtCheck.display,
          amountWei: amtCheck.value,
          learnerBalBefore: formatSST(learnerBal),
        };
        $("prevMilestone").textContent = `${m ? m.label : mId} (interface-only)`;
        $("prevFrom").textContent = shortAddr(state.account);
        $("prevTo").textContent = recCheck.value;
        $("prevAmount").textContent = `${amtCheck.display} SST`;
        $("prevLearnerBal").textContent = formatSST(learnerBal);
        $("prevGas").textContent = `${gasEst.toString()} units`;
        $("awardPreviewBox").classList.remove("hidden");
      } catch (err) {
        setError("awardError", parseWalletError(err));
      }
    });

    $("resetAwardBtn").addEventListener("click", () => {
      $("awardForm").reset();
      $("awardAmount").value = "10";
      $("awardPreviewBox").classList.add("hidden");
      state.awardTabDraft = null;
      setError("awardError", "");
    });

    $("cancelAwardBtn").addEventListener("click", () => {
      const d = state.awardTabDraft;
      $("awardPreviewBox").classList.add("hidden");
      state.awardTabDraft = null;
      if (d) {
        saveReceipt(d.milestoneId, {
          status: "cancelled",
          recipient: d.recipient,
          amount: d.amount,
          timestamp: new Date().toLocaleString(),
        });
        pushHistory({
          label: `Milestone Cancelled: ${d.milestoneLabel}`,
          status: "cancelled",
          amount: `${d.amount} SST`,
          txHash: "",
          gasInfo: "Cancelled — no transfer executed",
        });
        showTxStatus("cancelled", `Award Cancelled (${d.milestoneLabel})`, "No transfer was submitted; balances remain unchanged.");
      }
    });

    $("confirmAwardBtn").addEventListener("click", async () => {
      const d = state.awardTabDraft;
      if (!d) return;
      const beforeBal = await state.readContract.balanceOf(d.recipient);
      await executeWrite({
        actionLabel: `${d.milestoneLabel} Award (${d.amount} SST)`,
        historyLabel: `Milestone Award: ${d.milestoneLabel} → ${shortAddr(d.recipient)}`,
        amountDisplay: `${d.amount} SST`,
        estimateFn: () => state.writeContract.transfer.estimateGas(d.recipient, d.amountWei),
        sendFn: () => state.writeContract.transfer(d.recipient, d.amountWei),
        errorElId: "awardError",
        onSuccess: async (receiptObj) => {
          const afterBal = await state.readContract.balanceOf(d.recipient);
          saveReceipt(d.milestoneId, {
            status: "confirmed",
            recipient: d.recipient,
            amount: d.amount,
            amountWei: d.amountWei.toString(),
            beforeBal: formatSST(beforeBal),
            afterBal: formatSST(afterBal),
            ...receiptObj,
          });
          $("awardPreviewBox").classList.add("hidden");
          state.awardTabDraft = null;
          state.selectedMilestoneId = d.milestoneId;
        },
      });
    });

    // Tab 2: Direct Transfer
    $("transferForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("transferError", "");
      const toCheck = validateAddress($("transferTo").value, "Recipient address");
      if (!toCheck.ok) return setError("transferError", toCheck.error);
      const amtCheck = validateAmount($("transferAmount").value, { label: "Transfer amount" });
      if (!amtCheck.ok) return setError("transferError", amtCheck.error);
      if (!requireReadyForWrite("transferError")) return;

      await executeWrite({
        actionLabel: `Transfer ${amtCheck.display} SST`,
        historyLabel: `Direct Transfer → ${shortAddr(toCheck.value)}`,
        amountDisplay: `${amtCheck.display} SST`,
        estimateFn: () => state.writeContract.transfer.estimateGas(toCheck.value, amtCheck.value),
        sendFn: () => state.writeContract.transfer(toCheck.value, amtCheck.value),
        errorElId: "transferError",
      });
    });

    // Tab 3: Balance Lookup
    $("useConnectedForLookupBtn").addEventListener("click", () => {
      if (state.account) $("lookupAddress").value = state.account;
    });

    $("lookupForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("lookupError", "");
      const addrCheck = validateAddress($("lookupAddress").value, "Wallet address");
      if (!addrCheck.ok) return setError("lookupError", addrCheck.error);
      if (!state.readContract || !state.contractHealthy) {
        return setError("lookupError", "Connect MetaMask to a supported network with a verified SST contract first.");
      }
      try {
        const bal = await state.readContract.balanceOf(addrCheck.value);
        const totalSupply = state.tokenMeta?.totalSupply || ethers.parseUnits("1000000", 18);
        const pct = totalSupply > 0n ? Number((bal * 10000n) / totalSupply) / 100 : 0;
        $("lookupBalValue").textContent = formatSST(bal);
        $("lookupBalRaw").textContent = `Raw units: ${bal.toString()}`;
        $("lookupShareText").textContent = `${pct.toFixed(4)}% of total fixed supply`;
        $("lookupResult").classList.remove("hidden");
      } catch (err) {
        setError("lookupError", parseWalletError(err));
      }
    });

    // Tab 3: Contract Override
    $("overrideContractForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("overrideError", "");
      if (state.chainId === null) {
        return setError("overrideError", "Connect MetaMask first so the override binds to the active chain ID.");
      }
      const addrCheck = validateAddress($("overrideContractInput").value, "Contract address");
      if (!addrCheck.ok) return setError("overrideError", addrCheck.error);
      const overrides = loadJSON(STORAGE_KEYS.overrides, {});
      overrides[String(state.chainId)] = addrCheck.value;
      saveJSON(STORAGE_KEYS.overrides, overrides);
      await refreshContractAndDashboard();
    });

    $("clearOverrideBtn").addEventListener("click", async () => {
      if (state.chainId === null) return;
      const overrides = loadJSON(STORAGE_KEYS.overrides, {});
      delete overrides[String(state.chainId)];
      saveJSON(STORAGE_KEYS.overrides, overrides);
      $("overrideContractInput").value = getActiveContractAddress(state.chainId);
      setError("overrideError", "");
      await refreshContractAndDashboard();
    });

    // Tab 4: Approve Allowance
    $("approveForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("approveError", "");
      const spCheck = validateAddress($("approveSpender").value, "Spender address");
      if (!spCheck.ok) return setError("approveError", spCheck.error);
      const amtCheck = validateAmount($("approveAmount").value, { allowZero: true, label: "Allowance limit" });
      if (!amtCheck.ok) return setError("approveError", amtCheck.error);
      if (!requireReadyForWrite("approveError")) return;

      const labelText = amtCheck.value === 0n ? "Revoke Allowance" : `Approve ${amtCheck.display} SST`;
      await executeWrite({
        actionLabel: labelText,
        historyLabel: `${amtCheck.value === 0n ? "Revoke" : "Approve"} Spender ${shortAddr(spCheck.value)}`,
        amountDisplay: `${amtCheck.display} SST`,
        estimateFn: () => state.writeContract.approve.estimateGas(spCheck.value, amtCheck.value),
        sendFn: () => state.writeContract.approve(spCheck.value, amtCheck.value),
        errorElId: "approveError",
      });
    });

    $("revokeQuickBtn").addEventListener("click", async () => {
      setError("approveError", "");
      const spCheck = validateAddress($("approveSpender").value, "Spender address");
      if (!spCheck.ok) return setError("approveError", spCheck.error);
      if (!requireReadyForWrite("approveError")) return;

      await executeWrite({
        actionLabel: "Revoke Allowance (0 SST)",
        historyLabel: `Revoke Spender ${shortAddr(spCheck.value)}`,
        amountDisplay: "0 SST",
        estimateFn: () => state.writeContract.approve.estimateGas(spCheck.value, 0n),
        sendFn: () => state.writeContract.approve(spCheck.value, 0n),
        errorElId: "approveError",
      });
    });

    // Tab 4: Allowance Lookup
    $("useConnectedOwnerBtn").addEventListener("click", () => {
      if (state.account) $("lookupOwner").value = state.account;
    });
    $("useConnectedSpenderBtn").addEventListener("click", () => {
      if (state.account) $("lookupSpender").value = state.account;
    });

    $("allowanceLookupForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("allowanceLookupError", "");
      const ownerCheck = validateAddress($("lookupOwner").value, "Owner address");
      if (!ownerCheck.ok) return setError("allowanceLookupError", ownerCheck.error);
      const spCheck = validateAddress($("lookupSpender").value, "Spender address");
      if (!spCheck.ok) return setError("allowanceLookupError", spCheck.error);
      if (!state.readContract || !state.contractHealthy) {
        return setError("allowanceLookupError", "Connect MetaMask to a supported network with a verified SST contract first.");
      }
      try {
        const allow = await state.readContract.allowance(ownerCheck.value, spCheck.value);
        $("allowanceValue").textContent = formatSST(allow);
        $("allowanceRaw").textContent = `Raw units: ${allow.toString()}`;
        $("allowanceResult").classList.remove("hidden");
      } catch (err) {
        setError("allowanceLookupError", parseWalletError(err));
      }
    });

    // Tab 4: Delegated Transfer (transferFrom)
    $("transferFromForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setError("tfError", "");
      const fromCheck = validateAddress($("tfFrom").value, "Source (Owner) address");
      if (!fromCheck.ok) return setError("tfError", fromCheck.error);
      const toCheck = validateAddress($("tfTo").value, "Recipient address");
      if (!toCheck.ok) return setError("tfError", toCheck.error);
      const amtCheck = validateAmount($("tfAmount").value, { label: "Delegated amount" });
      if (!amtCheck.ok) return setError("tfError", amtCheck.error);
      if (!requireReadyForWrite("tfError")) return;

      await executeWrite({
        actionLabel: `Delegated transferFrom (${amtCheck.display} SST)`,
        historyLabel: `transferFrom ${shortAddr(fromCheck.value)} → ${shortAddr(toCheck.value)}`,
        amountDisplay: `${amtCheck.display} SST`,
        estimateFn: () =>
          state.writeContract.transferFrom.estimateGas(fromCheck.value, toCheck.value, amtCheck.value),
        sendFn: () =>
          state.writeContract.transferFrom(fromCheck.value, toCheck.value, amtCheck.value),
        errorElId: "tfError",
      });
    });
  }

  // ---------- Init ----------
  async function init() {
    if (!window.ethers) {
      showBanner(
        "Missing ethers.js Bundle",
        "Run 'npm run vendor:ethers' to copy ethers 6.13.5 UMD bundle into frontend/vendor/ethers.umd.min.js.",
        { isError: true }
      );
      return;
    }

    await loadPublicConfig();
    bindEvents();
    renderPathway();
    renderHistory();

    // Auto-detect already-authorized MetaMask account silently
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({ method: "eth_accounts" });
        if (accounts && accounts.length > 0) {
          await syncProviderAndAccount(accounts[0]);
          bindProviderListeners();
          return;
        }
      } catch {
        // Ignore silent check failure
      }
    }
    await refreshContractAndDashboard();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
