# Instagram activation and operational recovery

This repository is separate from Useless Data Labs. Do not reuse UDL's token, account ID, state, or publishing variables.

## Before activation

1. Create the chosen Humanity.exe Instagram account in Instagram and switch it to a professional Business or Creator account. Upload the provided profile artwork and bio. Confirm the exact handle.
2. In Meta's developer dashboard, use the appropriate business integration and official Instagram API route available to this account. For the same Unified Login integration pattern used by UDL, authorize only the dedicated Humanity.exe Instagram asset for basic profile and content publication. Do not grant personal-account access or include UDL. Do not assume the same app permissions or token lifetime are automatically applicable to a new brand; confirm the dashboard and any app-review requirements.
3. Obtain an authorized restricted access token and actual numeric Instagram user ID using the official Meta flow. Do not paste tokens into chat, commits, issues, or logs. Never reuse the UDL token.
4. Under this repository's Settings → Secrets and variables → Actions, configure the following.

### Repository secrets

| Name | Value |
|---|---|
| IG_ACCESS_TOKEN | Dedicated authorized Humanity.exe token |
| IG_USER_ID | Numeric ID of the exact Humanity.exe account |

### Repository variables

| Name | Value |
|---|---|
| IG_API_MODE | unified, only if dashboard confirms the Unified Login route |
| IG_API_VERSION | Exact supported API version from Meta dashboard (vXX.0) |
| IG_EXPECTED_USERNAME | Exact chosen username without @ |
| HUMANITY_AUTOPUBLISH | Leave unset or false until separately approved |

Legacy Instagram Login is an explicit alternative mode only for a confirmed compatible legacy token; never guess or automatically fall back across hosts. The client uses the official fixed Meta host and validates all assigned Instagram assets plus the exact ID and username. It refuses the UDL username. The exact capability and permissions must be tested before live publishing.

## Preview, verification and approved live test

- Actions → Humanity.exe Instagram publisher → Run workflow → **preview**. Download the preview artifact and inspect the rendered content. No Meta credentials are sent.
- Choose **verify**. This performs only read-only account checks. It is not proof of publish permission and it does not create media.
- Review the first post and confirm actual publishing permission in Meta.
- Only after separate owner approval, set HUMANITY_AUTOPUBLISH=true and perform a controlled manual **publish** test. Confirm the exact post on the real Instagram page and match the returned ID and ledger. Once that is confirmed, leave activation enabled for the approved schedule.
- Proposed daily slot: **18:37 Istanbul time (15:37 UTC)**, intentionally staggered from UDL's 18:17. This is configurable via the workflow cron. GitHub schedules may be delayed or dropped.

**No live authorization, account assignment or posting has been tested in this initial repository.** A valid token and correct permissions must be verified after the account is created. The schedule is conditional and cannot publish with the activation variable unset.

## Editorial review

The initial registry contains exactly the catalog's 60 content fingerprints and the reviewed renderer hash. It enforces the declared satire classification, format, caption disclosure, duplicate IDs/slides and valid theme. The pipeline refuses modified or unapproved records. This is a deterministic integrity gate; it does not independently judge taste, factual accuracy, originality against the internet or all harmful implications.

New posts require human editorial review of copy, satire classification, target, caption and rendered slides. Deliberately update the registry for new/changed content only after review, and keep published posts intact. Never regenerate approvals inside production or alter the ledger to force a post.

## Fail-closed safety

- Verify exact account before creating a claim and again immediately before publishing.
- Render in order and archive caption, media and manifest; compare exact SHA-256 hashes locally and at public immutable URLs.
- Claim and commit a unique post before asking Meta to publish. No automatic retry for POST requests or unclear publish results.
- Mark published only after a numeric media ID is returned; push the updated ledger.
- An unresolved claim halts future posts; one confirmed publication per Istanbul calendar day.
- A failed live workflow opens one deduplicated issue so the owner can inspect it.

### Recovery
Pause HUMANITY_AUTOPUBLISH. Do not run publish again if there may be an in-flight claim. Check Instagram and Actions logs, and obtain the real media ID and publication time if published. On a reviewed local checkout of the current default branch:

```sh
node automation/pipeline.cjs reconcile POST_ID VERIFIED_MEDIA_ID VERIFIED_ISO_PUBLISHED_AT
```

If absolutely certain the post never appeared:

```sh
node automation/pipeline.cjs reset-confirmed POST_ID CONFIRMED_NOT_PUBLISHED
```

Reset modifies the local ledger only and intentionally preserves the archive. Review and move the affected archive outside the repository, then remove its trackable copy in the same reviewed commit before resuming. Commit and push the reconciled state; never force-push around a failed claim. Resume only with owner approval.

## Future phases

Stories, poll stickers, Q&A, Reels, comments and analytics are not automatically published or collected in v0.1.0. The included ideas are drafts for manual use. Any automation depends on the exact currently supported Meta features and additional least-privilege permissions with separate approval.

Official references:
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/
- https://developers.facebook.com/docs/graph-api/reference/user/assigned_instagram_accounts/
- https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets
