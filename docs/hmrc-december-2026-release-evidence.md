# HMRC December 2026 release: MTD Lab evidence

Status: development branch only. No production deployment, HMRC submission, version subscription or approval has been performed.

Sources checked 21 December 2026:
- Forwarded HMRC Software Developer Support Team release note, received in solajacobs@gmail.com on 21 December 2026. It states production deployment on 15 December 2026.
- [HMRC MTD Income Tax service guide](https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/index.html), updated 15 December 2026.
- [Individuals Other Income v3](https://developer.service.hmrc.gov.uk/api-documentation/docs/api/service/individuals-other-income-api/3.0) and [Tax Liability Adjustments v1](https://developer.service.hmrc.gov.uk/api-documentation/docs/api/service/individuals-tax-liability-adjustments-api/1.0): both list sandbox and production endpoints. Live subscriptions and endpoint responses were not verified.

## Implemented in this branch

- Replaced unconditional production rejection of plant-and-machinery first-year allowances and tax refunded or set off with `HMRC_DEC_2026_PRODUCTION_FEATURES_ENABLED`. It defaults to false. The overall production-submission lock, tax-year timing, acting capacity and fraud-header checks remain in place.
- Other Income v3 additionally requires its existing `HMRC_OTHER_INCOME_V3_ENABLED` flag. The old tax-year version remains selected for 2025-26; the new version is selected for 2026-27 onwards only when allowed.
- Corrected annual, tax-liability, Other Income, version-health and AI Help wording that claimed these capabilities were always sandbox-only or that Calculations was v8. The version registry already selects Calculations v9 and Reliefs v3.
- Added regression tests for the separate production gate and v3 version selection.

Verification: `npm test` passed 92/92; `npm run build` passed. `npx tsc --noEmit` fails on pre-existing test imports ending in `.ts` (TS5097); the Next.js build type check passed. No authenticated HMRC sandbox or production call was made.

## Multi-business finalisation guard, 21 December 2026

- The shared year-end gate now requires a business ID for every retrieved HMRC income source and at least one quarterly obligation for each ID in the selected tax year. An open or unknown obligation status blocks finalisation. A fulfilled obligation for one business can no longer hide a missing second business.
- The end-of-year page, calculation page, intent-to-finalise route and Final Declaration route use the same source-aware check. Both server routes refuse to proceed if their readiness queries fail.
- Regression cases cover a missing second source, unidentified source/obligation and unknown status. After the calculation-ID guard below, local `npm test` passed 96/96 and `npm run build` passed. These are code checks, not HMRC sandbox acceptance evidence.
- The Final Declaration server now requires the latest accepted intent-to-finalise trigger and a subsequent accepted retrieval of the same calculation ID, tax year, taxpayer and acting capacity. A supplied URL/form ID or an in-year calculation cannot be declared on its own. The calculation page applies the same visibility gate. This follows [HMRC's tax return journey](https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/documentation/make-updates-at-tax-year-end.html), which requires the ID of the calculation the customer reviewed and agreed to.
- [HMRC's end-to-end guidance](https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/documentation/how-to-integrate.html) requires quarterly updates for each mandated business income source. Some ceased or exceptional sources may have no obligation in the chosen year; the conservative gate blocks those cases pending HMRC synchronisation and explicit handling, rather than assuming completion.

## Still outstanding before any production approval

- Confirm subscription/access to each required HMRC API version and run stateful sandbox scenarios for the exact annual, tax-liability and Other Income request/response schemas. The release notice alone is not endpoint acceptance evidence.
- Review Other Income v3 field-level schema and mapping, especially the new additional-income, expense and tax-taken-off fields and removed business receipts. Do not enable the production gate until the payload has been independently validated.
- Add or verify Capital Gains v3 incorporation-relief claims and the removed `nonStandardGains` field. No Capital Gains Income route was found under `app/api/hmrc` in this checkout.
- Review Self Assessment Accounts v4 revenue amendments and HMRC corrections, plus Calculations v9 metadata for post-finalisation amendments. No Self Assessment Accounts route was found under `app/api/hmrc` in this checkout.
- Review BSAS v7 and Business Income Source Summary v3 sandbox changes, including the removal of `residentialFinancialCostAmount`; do not mislabel sandbox-only functionality as production.
- Check HMRC's published retirement schedule for Capital Gains v2 and Reliefs v2 and deprecation of Calculations v8. The email did not give dates.
- Complete the broader previously approved P0/P1 audit remediation and sandbox evidence in this draft PR. Merging, production configuration, deployment and live filing remain separate decisions.
