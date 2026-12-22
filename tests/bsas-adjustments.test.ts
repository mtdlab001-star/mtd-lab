import test from 'node:test'
import assert from 'node:assert/strict'
import { bsasTriggerMatches, validateBsasAdjustmentForm } from '../lib/bsas-adjustments.ts'

test('rejects the deprecated UK property field for 2026-27 onwards', () => {
  const form=new FormData();form.set('residentialFinancialCost','10')
  assert.match(validateBsasAdjustmentForm(form,'2026-27','uk-property')||'', /no longer accepts/)
  assert.equal(validateBsasAdjustmentForm(form,'2025-26','uk-property'),null)
})

test('BSAS adjustment amounts accept signed pence but not zero or malformed values', () => {
  const form=new FormData()
  form.set('turnover','-50.25');assert.equal(validateBsasAdjustmentForm(form,'2026-27','self-employment'),null)
  for(const value of ['0','-0.00','12.345','not a number','100000000000']){
    form.set('turnover',value)
    assert.match(validateBsasAdjustmentForm(form,'2026-27','self-employment')||'', /non-zero/)
  }
})

test('adjustments require a recorded HMRC BSAS trigger for the same calculation and type', () => {
  const evidence={calculation_id:'calculation-1',request_summary:{businessId:'XBIS12345678901',typeOfBusiness:'self-employment'}}
  assert.equal(bsasTriggerMatches(evidence,'calculation-1','self-employment'),true)
  assert.equal(bsasTriggerMatches(evidence,'different','self-employment'),false)
  assert.equal(bsasTriggerMatches(evidence,'calculation-1','uk-property'),false)
  assert.equal(bsasTriggerMatches(null,'calculation-1','self-employment'),false)
  assert.equal(bsasTriggerMatches({calculation_id:'calculation-1',request_summary:{typeOfBusiness:'self-employment'}},'calculation-1','self-employment'),false)
})
