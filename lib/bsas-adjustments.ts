const adjustmentNames = new Set([
  'turnover','otherIncome','costOfGoods','paymentsToSubcontractors','wagesAndStaffCosts',
  'carVanTravelExpenses','premisesRunningCosts','maintenanceCosts','adminCosts',
  'interestOnBankOtherLoans','financeCharges','irrecoverableDebts','professionalFees',
  'depreciation','otherExpenses','advertisingCosts','businessEntertainmentCosts',
  'consolidatedExpenses','totalRentsReceived','premiumsOfLeaseGrant','reversePremiums',
  'otherPropertyIncome','repairsAndMaintenance','financialCosts','costOfServices',
  'residentialFinancialCost','otherPropertyExpenses','travelCosts',
  ...['costOfGoods','paymentsToSubcontractors','wagesAndStaffCosts','carVanTravelExpenses',
    'premisesRunningCosts','maintenanceCosts','adminCosts','interestOnBankOtherLoans',
    'financeCharges','irrecoverableDebts','professionalFees','depreciation','otherExpenses',
    'advertisingCosts','businessEntertainmentCosts'].map(name=>`${name}Disallowable`),
])

export function validateBsasAdjustmentForm(form: FormData, taxYear: string, businessType: string): string | null {
  if (Number(taxYear.slice(0,4)) >= 2026 && businessType === 'uk-property' && String(form.get('residentialFinancialCost')||'').trim()) {
    return 'HMRC no longer accepts residential financial cost BSAS adjustments for 2026-27 onwards. Review the annual property submission instead.'
  }
  for (const [name, raw] of form.entries()) {
    if (!adjustmentNames.has(name) || typeof raw !== 'string' || !raw.trim()) continue
    const value = raw.trim()
    if (!/^-?\d+(?:\.\d{1,2})?$/.test(value) || Number(value) === 0 || Math.abs(Number(value)) > 99999999999.99) {
      return `${name} must be a non-zero positive or negative adjustment of up to two decimal places.`
    }
  }
  return null
}

export function bsasTriggerMatches(
  evidence: { calculation_id?: string | null; request_summary?: { businessId?: string; typeOfBusiness?: string } | null } | null,
  calculationId: string,
  businessType: string,
): boolean {
  return Boolean(evidence?.calculation_id === calculationId && evidence.request_summary?.typeOfBusiness === businessType && evidence.request_summary?.businessId)
}
