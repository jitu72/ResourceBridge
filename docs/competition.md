# SEU CS Spark 2026 — Submission Acceptance Checklist

Source: Problem Booklet §§3, 3.1–3.4 (booklet pages 04–06).
`[ ]` = not yet verified. Tick only after personally checking the item.
This checklist asserts no item's status and invents no URLs, credentials, roles, or commit IDs.

## Hard cutoff

- [ ] **Final commit pushed on or before 31 Dec 2026, 18:00 BST (Dhaka)** — zero tolerance; any later commit = cancellation/disqualification. Exact commit ID to be recorded here after the final push: `________________`
- [ ] Stop all edits by 18:00 Dhaka, 31 Dec 2026.

## Portal & Team Leader

Portal: https://csspark.ieeecsseu.org/

- [ ] Team Leader submits **one entry per team** through the Official Portal and completes **every required field**.
- [ ] Portal entry, live link, credentials, video, `/docs`, and GitHub repo all refer to the **exact same version**.

## Required deliverables (§3.1)

- [ ] **Project Info:** title, selected domain, UN target number, intended users, problem statement, working features, known limitations — all present in the portal form.
- [ ] **Live Application Link:** direct HTTPS link, all services running; publicly accessible **without local setup, payment, or personal sign-up**.
- [ ] **Role-Based Demo Credentials:** see next section.
- [ ] **Demo Video Link:** one playable, **Public** YouTube or Google Drive link, **≤ 3:00** including titles/credits, Bangla or English narration/captions, demonstrating the submitted live build; playable without requesting access (§3.3).
- [ ] **Documentation:** working `/docs` on the live site (or clearly linked public equivalent) covering project overview, system setup, demo credentials, third-party/AI disclosures, and limitations.
- [ ] **Source Code:** **Public** GitHub link with exact commit ID, complete round commit history, dependency versions, and clear build/run instructions for that commit.
- [ ] **Test Materials:** safe synthetic/dummy sample data, setup steps, and repeatable tests verifying core functionality.

## Demo role credentials (§3.1) — only if the app has auth/RBAC

- [ ] Working, **pre-created** logins (Email/Username & Password) for the **Admin Panel and every user role actually present** in the app (booklet examples only: Admin, User, Moderator, Vendor) — do not list roles the app does not have.
- [ ] Same credentials supplied in **both** the submission form **and** `/docs`.
- [ ] Each account logs in immediately and can exercise its role-specific features — **no registration, email verification, or manual approval**.

## GitHub rules (§3.2)

- [ ] Brand-new repo created **after 30 Dec 2026, 18:00 BST**, built from scratch in the round, with clear progressive history; no copy/paste/clone/fork/migration from any pre-existing repo or product.
- [ ] Repo may be Private during the round but is **Public before submitting**; repo, live deployment, and demo video stay Public until official results are confirmed.

## Disclosure & safety (§3.4)

- [ ] Every third-party library/API/dataset/reused asset/generative-AI tool documented in **both** `/docs` and `README.md`, separating tool contributions from team-built work.
- [ ] All mocked/hardcoded/simulated data or features explicitly labelled in **both** the demo video and documentation.
- [ ] **No real API keys, tokens, passwords, or private credentials committed** to the public repo (demo login credentials above are the booklet-required exception for judges' test accounts only).

## Final same-version cross-check (Team Leader, before pressing submit)

- [ ] Re-open every submitted link as a judge would (public, no sign-up/payment/access request) and confirm it loads the submitted build.
- [ ] Confirm the commit ID in the portal/docs matches the final pushed commit and live build.
- [ ] Confirm the video shows the submitted live build and is ≤ 3:00.
