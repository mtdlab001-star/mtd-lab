import assert from 'node:assert/strict'
import { test } from 'node:test'
import { preserveOtherIncome, validateOtherIncomeAmounts, validateOtherIncomeRecord } from '../lib/other-income-preservation.ts'

test('preserves untouched HMRC categories and strips retrieval metadata', () => {
  assert.deepEqual(preserveOtherIncome({submittedOn:'2026-01-01',omittedForeignIncome:{amount:50}}, {overseasIncomeAndGains:{gainAmount:10}}), {
    omittedForeignIncome:{amount:50}, overseasIncomeAndGains:{gainAmount:10},
  })
})

test('merges additional income categories and unedited fields', () => {
  assert.deepEqual(preserveOtherIncome({additionalIncome:{miscellaneousIncome:{amountBeforeTax:100,taxDeducted:5},taxableAnnualPayments:{amountBeforeTax:20}}}, {additionalIncome:{miscellaneousIncome:{amountBeforeTax:110}}}), {
    additionalIncome:{miscellaneousIncome:{amountBeforeTax:110,taxDeducted:5},taxableAnnualPayments:{amountBeforeTax:20}},
  })
})

test('stops a single-entry form replacing an existing HMRC array', () => {
  assert.throws(() => preserveOtherIncome({benefitFromPreOwnedAssets:[{typeOfAsset:'Property',amountOfBenefit:10}]}, {benefitFromPreOwnedAssets:[{typeOfAsset:'Asset',amountOfBenefit:20}]}), /already holds benefitFromPreOwnedAssets/)
})

test('rejects malformed monetary inputs instead of silently dropping them', () => {
  const form = new FormData()
  form.set('additionalAmountBeforeTax', '-1')
  assert.match(validateOtherIncomeAmounts(form) || '', /nonnegative/)
  form.set('additionalAmountBeforeTax', '2.345')
  assert.match(validateOtherIncomeAmounts(form) || '', /two decimal/)
  form.set('additionalAmountBeforeTax', '2.34')
  assert.equal(validateOtherIncomeAmounts(form), null)
})

test('checks additional income constraints after merging HMRC values', () => {
  const merged = preserveOtherIncome({additionalIncome:{miscellaneousIncome:{amountBeforeTax:100,taxDeducted:20}}}, {additionalIncome:{miscellaneousIncome:{amountBeforeTax:10}}})
  assert.match(validateOtherIncomeRecord(merged) || '', /tax deducted cannot exceed/)
})
