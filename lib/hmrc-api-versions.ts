export const HMRC_API_VERSIONS = {
  selfEmploymentBusiness: '5.0',
  propertyBusiness: '6.0',
  businessDetails: '2.0',
  obligations: '3.0',
  individualCalculations: '9.0',
  reliefs: '3.0',
  bsas: '7.0',
  losses: '7.0',
  employments: '2.0',
  stateBenefits: '2.0',
  taxLiabilityAdjustments: '1.0',
  otherIncome: '2.0',
  agentAuthorisation: '2.0',
  agentClientRelationships: '1.0',
  testSupport: '1.0',
  testUsers: '1.0',
} as const

export type HmrcApiName = keyof typeof HMRC_API_VERSIONS

export function hmrcAcceptHeader(api: HmrcApiName) {
  return `application/vnd.hmrc.${HMRC_API_VERSIONS[api]}+json`
}

export function hmrcOtherIncomeV3Enabled(environment = process.env.HMRC_ENVIRONMENT) {
  return process.env.HMRC_OTHER_INCOME_V3_ENABLED === 'true' &&
    (environment !== 'production' || process.env.HMRC_DEC_2026_PRODUCTION_FEATURES_ENABLED === 'true')
}

export function hmrcOtherIncomeAcceptHeader(taxYear: string) {
  if (Number(taxYear.slice(0, 4)) >= 2026) {
    if (!hmrcOtherIncomeV3Enabled()) throw new Error('Other Income v3 is not enabled; production requires separate MTD Lab compatibility approval.')
    return 'application/vnd.hmrc.3.0+json'
  }
  return hmrcAcceptHeader('otherIncome')
}

export function hmrcApiVersionSnapshot() {
  return Object.entries(HMRC_API_VERSIONS).map(([api, version]) => ({ api, version,
    ...(api === 'otherIncome' ? { taxYear2026Version: '3.0', taxYear2026Enabled: hmrcOtherIncomeV3Enabled() } : {}),
  }))
}
