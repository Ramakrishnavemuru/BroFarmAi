# Verification record

Checked on 8 December 2026. This record describes the independent publishing copy; Desktop originals were inspected read-only.

## Existing tests and functional checks

15 existing unittest cases passed, including supplied crop, disease and yield model paths. Frontend production build passed. A real crop recommendation from example form inputs was verified in the browser and captured.

## Checks not established

External Groq, weather, market and translation services were not called with the local keys. Provider/market tests use mocks. No browser automated test suite is defined for this frontend. Model accuracy and public data/media rights were not independently established.

## Secrets and privacy review

The owner approved replacing the copied hardcoded Groq key with an environment lookup and creating a clean publication history. The complete prior copied Git directory and a verified all-ref bundle are archived locally; Desktop history and the existing remote are unchanged. Local .env values and the accounts database remain excluded. Real provider keys should be reviewed/rotated, and Firebase-formatted client keys reviewed for appropriate restrictions. The new publication history is rescanned before upload.

Gitleaks scans were supplemented by credential-named literal checks, notebook/source inspection, large-file review and a separate scan of BroFarmAi history. Pattern scanning cannot prove the absence of every secret or private record. No credential was tested against a provider.

## JavaScript dependency audit

`npm audit` reported no known advisories in the supplied lockfile during this check. This is a registry scan, not proof that the application has no vulnerabilities.

## Python dependency audit

`pip-audit` matched known advisories for these installed runtime packages. Versions were resolved from the unchanged requirements; this is not a reachability assessment.

| Package | Installed version | Distinct reported IDs |
| --- | --- | --- |
| `keras` | `3.11.3` | 13 |
| `pillow` | `11.3.0` | 59 |

The audit also flagged environment packaging tools (`pip`, `setuptools`), which are outside application source and are reported separately from runtime packages.

## Source preservation

Dependency manifests, model artifacts and notebook bytes are preserved. Application source is preserved apart from the owner-approved key lookup and import os. Other changes are limited to README/documentation, custom SVG assets, genuine screenshots, .gitignore and example environment files. Generated caches/dependencies are excluded. Existing source issues are documented rather than silently repaired. No new license was added.
