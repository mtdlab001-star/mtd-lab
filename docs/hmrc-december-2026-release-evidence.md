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
- Run authenticated Other Income v3 sandbox request/response scenarios, including the new additional-income, expense and tax-taken-off fields and removed business receipts. Do not enable the production gate based on local schema checks alone.
- Add or verify Capital Gains v3 incorporation-relief claims and the removed `nonStandardGains` field. No Capital Gains Income route was found under `app/api/hmrc` in this checkout.
- Review Self Assessment Accounts v4 revenue amendments and HMRC corrections, plus Calculations v9 metadata for post-finalisation amendments. No Self Assessment Accounts route was found under `app/api/hmrc` in this checkout.
- Run BSAS v7 and Business Income Source Summary v3 sandbox scenarios, including adjusted profit/loss and foreign tax paid. UK property `residentialFinancialCost` submission is now blocked for 2026-27 onwards; do not mislabel sandbox-only functionality as production.
- Check HMRC's published retirement schedule for Capital Gains v2 and Reliefs v2 and deprecation of Calculations v8. The email did not give dates.
- Complete the broader previously approved P0/P1 audit remediation and sandbox evidence in this draft PR. Merging, production configuration, deployment and live filing remain separate decisions.

## Other Income v3 schema review, 21 December 2026

- Compared the 2026-27 request and retrieval schemas and HMRC's rule validator in [HMRC's source repository](https://github.com/hmrc/individuals-other-income-api/tree/main/resources/public/api/conf/3.0/schemas). The current form's eight additional-income categories and pre-owned-asset fields map to the published schema; business receipts are excluded for 2026-27 onwards.
- Corrected the Additional Income input guard: `amountBeforeTax` is required and `taxDeducted` must not exceed it. Invalid, negative, over-precision or out-of-range monetary input now stops before an HMRC call, instead of being silently omitted.
- The PUT route retrieves the current HMRC record immediately before writing and copies across untouched categories, omitting response-only `submittedOn`. Nested Additional Income categories and untouched properties are retained. It refuses to overwrite a populated array category from the single-entry form because the entry to amend cannot be identified. A failed GET (except a missing record), unexpected response or invalid merged breakdown stops the PUT.
- Local verification: `npm test` passed 101/101; `npm run build` passed. This is schema and local regression evidence only. No authenticated stateful sandbox acceptance, production subscription or filing has been verified. The 2026-27 tax year has not ended, so the submission route remains locked even if the compatibility flag is enabled.
- Add or verify Capital Gains v3 incorporation-relief claims and the removed `nonStandardGains` field. No Capital Gains Income route was found under `app/api/hmrc` in this checkout.
- Review Self Assessment Accounts v4 revenue amendments and HMRC corrections, plus Calculations v9 metadata for post-finalisation amendments. No Self Assessment Accounts route was found under `app/api/hmrc` in this checkout.
- Review BSAS v7 and Business Income Source Summary v3 sandbox changes, including the removal of `residentialFinancialCostAmount`; do not mislabel sandbox-only functionality as production.
- Check HMRC's published retirement schedule for Capital Gains v2 and Reliefs v2 and deprecation of Calculations v8. The email did not give dates.
- Complete the broader previously approved P0/P1 audit remediation and sandbox evidence in this draft PR. Merging, production configuration, deployment and live filing remain separate decisions.

## Capital Gains v3 and BSAS v7 review, 21 December 2026

- [HMRC Capital Gains Income v3](https://developer.service.hmrc.gov.uk/api-documentation/docs/api/service/individuals-capital-gains-income-api/3.0) is available in sandbox and production. MTD Lab has no Capital Gains Income route or submission form in this checkout. Incorporation-relief claim codes, removal of `nonStandardGains` and signed `adjustmentAmount` therefore remain an unimplemented journey, not a tested migration. Do not claim Capital Gains v3 support or approval.
- Compared MTD Lab's BSAS adjustment form with [HMRC's 2026-27 UK property request schema](https://github.com/hmrc/self-assessment-bsas-api/blob/main/resources/public/api/conf/7.0/schemas/submit_uk_property_accounting_adjustments/def4/request.json). HMRC describes `residentialFinancialCost` as deprecated and says submitted values are no longer accepted. The 2026-27 form no longer offers this field, and the server rejects it even if posted manually. Earlier years remain available.
- The adjustment inputs now reject zero, malformed, over-precision and out-of-range values before HMRC calls, while retaining signed positive and negative adjustments. [HMRC's year-end guide](https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/documentation/make-updates-at-tax-year-end.html) says these are deltas, not revised totals, and blank fields use cumulative-update totals. Authenticated sandbox acceptance and verification of the full BSAS trigger/retrieval journey are still outstanding.
- Complete the broader previously approved P0/P1 audit remediation and sandbox evidence in this draft PR. Merging, production configuration, deployment and live filing remain separate decisions.

## BSAS calculation ID provenance, 22 December 2026

- [HMRC's year-end guide](https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/documentation/make-updates-at-tax-year-end.html) requires the calculation ID returned by the BSAS trigger for a subsequent accounting adjustment.
- MTD Lab now records an accepted trigger with its taxpayer, tax year, business ID, business type and calculation ID in the tenant-scoped audit. The adjustment route requires matching recorded evidence before making an HMRC POST. If HMRC returns no ID or the audit write fails, the form cannot proceed from that trigger.
- `npm test` passed 104/104; `npm run build` passed. No authenticated BSAS trigger/adjust/retrieve sandbox journey was run. The route still needs digital-record linkage and downstream retrieval validation before production readiness can be claimed.
- Add or verify Capital Gains v3 incorporation-relief claims and the removed `nonStandardGains` field. No Capital Gains Income route was found under `app/api/hmrc` in this checkout.
- Review Self Assessment Accounts v4 revenue amendments and HMRC corrections, plus Calculations v9 metadata for post-finalisation amendments. No Self Assessment Accounts route was found under `app/api/hmrc` in this checkout.
- Review BSAS v7 and Business Income Source Summary v3 sandbox changes, including the removal of `residentialFinancialCostAmount`; do not mislabel sandbox-only functionality as production.
- Check HMRC's published retirement schedule for Capital Gains v2 and Reliefs v2 and deprecation of Calculations v8. The email did not give dates.

## Capital Gains v3 and BSAS v7 review, 21 December 2026

- [HMRC Capital Gains Income v3](https://developer.service.hmrc.gov.uk/api-documentation/docs/api/service/individuals-capital-gains-income-api/3.0) is available in sandbox and production. MTD Lab has no Capital Gains Income route or submission form in this checkout. Incorporation-relief claim codes, removal of `nonStandardGains` and signed `adjustmentAmount` therefore remain an unimplemented journey, not a tested migration. Do not claim Capital Gains v3 support or approval.
- Compared MTD Lab's BSAS adjustment form with [HMRC's 2026-27 UK property request schema](https://github.com/hmrc/self-assessment-bsas-api/blob/main/resources/public/api/conf/7.0/schemas/submit_uk_property_accounting_adjustments/def4/request.json). HMRC describes `residentialFinancialCost` as deprecated and says submitted values are no longer accepted. The 2026-27 form no longer offers this field, and the server rejects it even if posted manually. Earlier years remain available.
- The adjustment inputs now reject zero, malformed, over-precision and out-of-range values before HMRC calls, while retaining signed positive and negative adjustments. [HMRC's year-end guide](https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/documentation/make-updates-at-tax-year-end.html) says these are deltas, not revised totals, and blank fields use cumulative-update totals. Authenticated sandbox acceptance and verification of the full BSAS trigger/retrieval journey are still outstanding.
- Complete the broader previously approved P0/P1 audit remediation and sandbox evidence in this draft PR. Merging, production configuration, deployment and live filing remain separate decisions.
