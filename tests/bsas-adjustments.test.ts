import test from 'node:test'
import assert from 'node:assert/strict'
import { validateBsasAdjustmentForm } from '../lib/bsas-adjustments.ts'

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
