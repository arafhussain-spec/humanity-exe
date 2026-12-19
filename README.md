# humanity.exe

**Intelligent species. Questionable programming.**

An independent digital satire publication documenting the quirks, contradictions and accidental comedy of modern life as fictional software diagnostics.

![Humanity.exe launch graphic samples](brand/preview.jpg)

## Brand

English-language original satire; deadpan, observational and humane. The graphic system uses Terminal Black, Analog White, Signal Green and a monospaced operating-system motif.

Content series: Bug Report · System Error · Patch Notes · Feature or Bug? · Species Log · Feature Request.

- [Brand kit](brand/GUIDELINES.md) and [profile artwork](brand/profile.png)
- [60-post editorial catalog](automation/catalog.json) (51 single-image posts and nine two-slide carousels; observational-depth editorial revision)
- [Story and Reel concept bank](docs/STORIES-AND-REELS.md)
- [Instagram activation and recovery guide](docs/SETUP.md)

## Operating status

**Instagram publication is authorized for [@humanity.exe__](https://www.instagram.com/humanity.exe__/) and scheduled daily at 18:37 Türkiye time (15:37 UTC).** Credentials are stored only in repository secrets. Deployment alone does not publish a post; the guarded publishing workflow is the only automated path to Meta.

Approved posts render to original 1080 × 1350 JPEGs from reusable layouts. Captions explicitly frame the work as satire. No paid AI service or always-running server is required.

The pipeline verifies content and account identity, publishes no more than once per Istanbul calendar day, persists an in-flight claim before sending any media, and stops on uncertainty. It refuses the Useless Data Labs username. It has no automatic live AI generation, no automatic engagement bot, and no permission to post to any other brand.

## Quick start

Requires Node.js 22+, Python 3.12+, Pillow and DejaVu fonts (installed on the standard Ubuntu runner).

```sh
python -m pip install -r requirements.txt
npm test
npm run preview
npm run render-all
```

Local previews at `preview/` are ignored by Git. Once activated, the public JPEG archive lives in `published_media/` so Meta can fetch immutable raw GitHub URLs. The owner chose a public repository; therefore the intended content catalog, captions and code are public.

## Project map

| Area | Purpose |
|---|---|
| `brand/` | Identity, profile graphic and preview sheet |
| `automation/catalog.json` | Reviewed original content queue |
| `automation/reviewed-catalog.json` | Explicit editorial fingerprints and renderer integrity |
| `automation/render.py` | Local, deterministic graphic generation |
| `automation/pipeline.cjs` | Ledger, editorial gate, claim, publish and recovery |
| `automation/instagram.cjs` | Strict official Meta API client |
| `automation/state.json` | Independent publication ledger |
| `.github/workflows/` | Preview, verification, publishing, CI |
| `tests/` | Mocked integration and safety tests |

The Meta client is adapted from the owner's Useless Data Labs project, but no UDL secrets, content, ledger or publication history are reused. License selection is reserved for the owner.
