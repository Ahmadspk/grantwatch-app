import { createClient, createAccount, generatePrivateKey } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const CONTRACT = "0x39196F2A26820031ea84A2F076bAD5679a178af5";
const $ = (id) => document.getElementById(id);
const log = (m) => { $("log").textContent += m + "\n"; };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Throwaway demo account, generated in-browser, Studio test GEN only.
function loadAccount() {
  const k = "grantwatch-demo-grantee";
  let pk = localStorage.getItem(k);
  if (!pk) { pk = generatePrivateKey(); localStorage.setItem(k, pk); }
  return createAccount(pk);
}
const account = loadAccount();
const client = createClient({ chain: studionet, account });
$("account").textContent = account.address;

async function fund(address) {
  await fetch("https://studio.genlayer.com/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "sim_fundAccount",
      params: [address, 10],
    }),
  });
}

async function write(functionName, args) {
  await fund(account.address);
  const est = await client.estimateTransactionFeesForWrite({
    address: CONTRACT, functionName, args,
  }).catch(() => client.estimateTransactionFees());
  const hash = await client.writeContract({
    address: CONTRACT, functionName, args,
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
  log(functionName + " tx " + hash + " — waiting for finalization…");
  const receipt = await client.waitForTransactionReceipt({
    hash, waitUntil: "finalized", interval: 5000, retries: 90,
  });
  log(functionName + " finalized, status " + receipt.status +
      (receipt.result_name ? " (" + receipt.result_name + ")" : ""));
  return receipt;
}

const read = (functionName, args) =>
  client.readContract({ address: CONTRACT, functionName, args });

function busy(btn, fn) {
  return async () => {
    btn.disabled = true;
    try { await fn(); await refresh(); }
    catch (e) { log("Error: " + (e?.message ?? e)); }
    finally { btn.disabled = false; }
  };
}

$("createGrant").addEventListener("click", busy($("createGrant"), async () => {
  await write("create_grant", [
    $("granteeId").value.trim(), $("grantTitle").value,
    $("program").value.trim(), $("summary").value,
  ]);
  const ids = await read("list_grant_ids", []);
  const last = ids[ids.length - 1];
  if (last) { $("grantId").value = last; log("Created " + last); }
}));

$("addMilestone").addEventListener("click", busy($("addMilestone"), async () => {
  await write("add_milestone", [
    $("grantId").value.trim(), $("msTitle").value, $("criteria").value,
  ]);
  const ids = await read("list_milestone_ids", []);
  const last = ids[ids.length - 1];
  if (last) { $("milestoneId").value = last; log("Registered " + last); }
}));

$("submitEvidence").addEventListener("click", busy($("submitEvidence"), async () => {
  await write("submit_evidence", [
    $("milestoneId").value.trim(), $("evidenceUrl").value.trim(), $("note").value,
  ]);
}));

$("assess").addEventListener("click", busy($("assess"), async () => {
  const id = $("milestoneId").value.trim();
  await write("assess", [id]);
  const ms = await read("get_milestone", [id]);
  log("Verdict: " + ms.verdict + " · progress " + ms.progress_pct + "% · " + ms.reasoning);
}));

function milestoneHtml(ms) {
  const pct = Math.max(0, Math.min(100, Number(ms.progress_pct) || 0));
  const verdict = ms.verdict
    ? `<span class="badge ${esc(ms.verdict)}">${esc(ms.verdict)}</span>
       <b>${esc(pct)}% progress</b>
       <div class="bar"><i style="width:${pct}%"></i></div>`
    : `<span class="badge ${esc(ms.status)}">${esc(ms.status)}</span>`;
  return `<div class="milestone">
    <h4>${esc(ms.id)} · ${esc(ms.title)} ${verdict}</h4>
    <p><b>Locked criteria:</b> ${esc(ms.criteria)}</p>
    ${ms.evidence_url ? `<p class="muted">Evidence: <a href="${esc(ms.evidence_url)}">${esc(ms.evidence_url)}</a>
      ${ms.evidence_note ? "— " + esc(ms.evidence_note) : ""}</p>` : ""}
    ${ms.reasoning ? `<p><b>Validator reasoning:</b> ${esc(ms.reasoning)}</p>` : ""}
  </div>`;
}

function grantCard(grant, milestones) {
  const avg = Math.max(0, Math.min(100, Number(grant.avg_progress_pct) || 0));
  return `<article class="card grant">
    <h3>${esc(grant.id)} · ${esc(grant.title)}</h3>
    <p class="muted">${esc(grant.program)} · grantee <b>${esc(grant.grantee_id)}</b>
      (<span class="mono">${esc(grant.grantee_address)}</span>)</p>
    ${grant.summary ? `<p>${esc(grant.summary)}</p>` : ""}
    <p><b>Progress ledger:</b> ${esc(grant.milestones_assessed)}/${esc(grant.milestones_total)}
      milestones assessed · ${esc(grant.met_count)} MET · ${esc(grant.partial_count)} PARTIAL ·
      ${esc(grant.not_met_count)} NOT_MET · average progress <b>${esc(avg)}%</b></p>
    <div class="bar"><i style="width:${avg}%"></i></div>
    ${milestones.length ? milestones.map(milestoneHtml).join("")
      : `<p class="muted">No milestones registered yet.</p>`}
  </article>`;
}

async function refresh() {
  const [stats, grantIds, milestoneIds] = await Promise.all([
    read("get_stats", []),
    read("list_grant_ids", []),
    read("list_milestone_ids", []),
  ]);
  $("stats").innerHTML =
    `<div><b>${esc(stats.total_grants)}</b><span>grants</span></div>
     <div><b>${esc(stats.total_milestones)}</b><span>milestones</span></div>
     <div><b>${esc(stats.assessed_milestones)}</b><span>assessed</span></div>
     <div><b>${esc(stats.met)}</b><span>MET</span></div>
     <div><b>${esc(stats.partial)}</b><span>PARTIAL</span></div>
     <div><b>${esc(stats.not_met)}</b><span>NOT_MET</span></div>`;
  $("policy").textContent =
    `Consensus rule: validators must agree on the verdict exactly and on ` +
    `progress_pct within ${stats.progress_tolerance} points — agreement covers ` +
    `the quantitative progress claim, not just the label. Criteria are locked ` +
    `at registration, before evidence is submitted.`;
  const milestones = [];
  for (const id of milestoneIds) milestones.push(await read("get_milestone", [id]));
  const grants = [];
  for (const id of grantIds) grants.push(await read("get_grant", [id]));
  $("grants").innerHTML = grants.length
    ? grants.slice().reverse().map((g) =>
        grantCard(g, milestones.filter((m) => m.grant_id === g.id))).join("")
    : `<p class="muted">No grants yet — register the first one above.</p>`;
}

$("refresh").addEventListener("click", () =>
  refresh().catch((e) => log("Error: " + (e?.message ?? e))));

refresh().catch((e) => {
  $("stats").innerHTML = "<span>Could not read chain state: " + esc(e?.message ?? e) + "</span>";
});
