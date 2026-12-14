# GrantWatch — consensus-verified grant milestone tracking

A complete web app on top of the GrantWatch Intelligent Contract.
GenLayer consensus is the core of the workflow: whether a grant
milestone is actually complete is decided by validators fetching the
evidence, not by the grantee's own status report.

## What it does

1. **Register a grant** — grantee ID, title, program, summary.
2. **Register milestones with locked criteria** — acceptance criteria
   are written on-chain before judging; only the grantee who created
   the grant can add milestones or submit evidence.
3. **Submit evidence** — a public evidence URL plus a note (the note
   is a claim, not proof).
4. **Consensus assesses** — leader and validators independently fetch
   the evidence page and decide MET / PARTIAL / NOT_MET plus
   `progress_pct`. `gl.eq_principle.prompt_comparative` requires exact
   verdict agreement AND progress agreement within 15 points, so
   consensus covers the quantitative progress claim, not just the
   label. Anyone may trigger assessment; the judgment is by consensus,
   not by the caller.
5. **Public progress ledger** — each assessment updates the grant's
   on-chain ledger (milestones assessed, MET/PARTIAL/NOT_MET counts,
   average progress), shown in the app for funders and the public.

Honest demo limits: no funds move and no tranches are released — this
is the verification and public-ledger layer a grant program could gate
payouts on. Program/grantee names are self-declared. Test GEN only.

## Live deployment

- App: served from this repository via GitHub Pages (`index.html` +
  `bundle.js`, no build step needed to view) — hosting step pending at
  package time, see SUBMISSION-PACKAGE.md.
- Contract (GenLayer Studio, chain 61999):
  `0x39196F2A26820031ea84A2F076bAD5679a178af5`
- Explorer: https://explorer-studio.genlayer.com/address/0x39196F2A26820031ea84A2F076bAD5679a178af5

## Verified on-chain results shown in the app

One demo grant (`grant_1`) with milestones assessed against the same
evidence URL, so the verdict differences come only from the locked
criteria — validators discriminate, they do not rubber-stamp:

- `milestone_1` (publish a first-contract tutorial incl. deploy steps):
  **PARTIAL, 35%** — the fetched page shows the Python contract
  structure, but the fetched evidence did not show deployment/
  interaction steps, so only part of the criteria was demonstrated.
- `milestone_2` (control: audited production mainnet app handling real
  user funds): **NOT_MET, 0%** — a tutorial page demonstrates none of
  it, despite the grantee's note claiming completion.
- `milestone_3` (publish a reference page on Intelligent Contract
  structure in Python): **MET, 100%** — validators confirmed the
  version/Depends header, `from genlayer import *`, contract class and
  decorator rules in the fetched evidence.

Ledger after all three: 3/3 assessed, 1 MET / 1 PARTIAL / 1 NOT_MET,
average progress 45%.

## How the app talks to GenLayer

`app.js` uses `genlayer-js` against Studio (`studionet`):
`readContract` for `get_stats` / `list_grant_ids` / `get_grant` /
`list_milestone_ids` / `get_milestone`, and `writeContract` for
`create_grant` / `add_milestone` / `submit_evidence` / `assess`,
waiting for finalization before refreshing from chain state.
`bundle.js` is the esbuild browser bundle of `app.js`
(`esbuild app.js --bundle --minify --format=iife --platform=browser
--outfile=bundle.js`).

Demo accounts are throwaway keys generated in the visitor's browser
and funded from the Studio faucet (test GEN only). No real funds, no
wallet connection, never paste a real private key.
