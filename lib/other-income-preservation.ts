const otherIncomeFields = [
  'postCessationReceipts', 'businessReceipts', 'allOtherIncomeReceivedWhilstAbroad',
  'overseasIncomeAndGains', 'chargeableForeignBenefitsAndGifts', 'omittedForeignIncome',
  'benefitFromPreOwnedAssets', 'additionalIncome',
] as const

type RecordBody = Record<string, unknown>

export function preserveOtherIncome(existing: RecordBody, changes: RecordBody): RecordBody {
  const result: RecordBody = {}
  for (const field of otherIncomeFields) {
    const oldValue = existing[field]
    const newValue = changes[field]
    if (newValue === undefined) {
      if (oldValue !== undefined) result[field] = oldValue
      continue
    }
    // A single-row form cannot identify which existing array row to amend.
    if (Array.isArray(newValue) && Array.isArray(oldValue) && oldValue.length) {
      throw new Error(`HMRC already holds ${field}. Review the existing entries before replacing this list.`)
    }
    if (newValue && oldValue && typeof newValue === 'object' && typeof oldValue === 'object' && !Array.isArray(newValue) && !Array.isArray(oldValue)) {
      const merged = {...oldValue as RecordBody, ...newValue as RecordBody}
      if (field === 'additionalIncome') {
        for (const [category, update] of Object.entries(newValue)) {
          const previous = (oldValue as RecordBody)[category]
          if (previous && update && typeof previous === 'object' && typeof update === 'object') {
            merged[category] = {...previous as RecordBody, ...update as RecordBody}
          }
        }
      }
      result[field] = merged
    } else result[field] = newValue
  }
  return result
}

export function validateOtherIncomeAmounts(form: FormData): string | null {
  for (const [key, value] of form.entries()) {
    if (!/(Amount|Gross|Benefit|Cost|Gift|Expenses|TaxDeducted|Losses|TaxTakenOff|WithholdingTax|BeforeTax)$/i.test(key) || typeof value !== 'string' || !value.trim()) continue
    const amount = Number(value)
    if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()) || !Number.isFinite(amount) || amount > 99999999999.99) {
      return `${key} must be a nonnegative amount with at most two decimal places.`
    }
  }
  return null
}

export function validateOtherIncomeRecord(record: RecordBody): string | null {
  const additional = record.additionalIncome
  if (!additional || typeof additional !== 'object' || Array.isArray(additional)) return null
  for (const [category, entry] of Object.entries(additional)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return `HMRC returned an unexpected ${category} record.`
    const amounts = entry as RecordBody
    if (typeof amounts.amountBeforeTax !== 'number') return `${category} requires an amount before tax.`
    if (typeof amounts.taxDeducted === 'number' && amounts.taxDeducted > amounts.amountBeforeTax) {
      return `${category}: tax deducted cannot exceed the amount before tax.`
    }
  }
  return null
}
