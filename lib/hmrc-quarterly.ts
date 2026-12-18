export function taxYearFromDate(value:string){
  const [y,m,d]=value.split('-').map(Number)
  if(!y||!m||!d) throw new Error('Invalid period start date')
  const start=m>4||(m===4&&d>=6)?y:y-1
  return `${start}-${String(start+1).slice(-2)}`
}

const n=(v:any)=>Number(v||0)
const clean=(obj:Record<string,any>)=>Object.fromEntries(Object.entries(obj).filter(([,v])=>v!==undefined&&v!==null))

export function buildSelfEmploymentCumulativePayload(p:any){
  return {
    periodDates:{periodStartDate:p.periodStart,periodEndDate:p.periodEnd},
    periodIncome:clean({turnover:n(p.turnover),other:n(p.otherIncome),taxTakenOffTradingIncome:n(p.taxTakenOff)}),
    periodExpenses:clean({costOfGoods:n(p.costOfGoods),paymentsToSubcontractors:n(p.cisPayments),wagesAndStaffCosts:n(p.staffCosts),carVanTravelExpenses:n(p.travelCosts),premisesRunningCosts:n(p.premisesCosts),maintenanceCosts:n(p.repairsMaintenance),adminCosts:n(p.officeCosts),businessEntertainmentCosts:n(p.businessEntertainment),advertisingCosts:n(p.advertisingCosts),interestOnBankOtherLoans:n(p.interestLoans),financeCharges:n(p.financialCharges),irrecoverableDebts:n(p.badDebts),professionalFees:n(p.professionalFees),depreciation:n(p.depreciation),otherExpenses:n(p.otherExpenses)}),
    periodDisallowableExpenses:clean({costOfGoodsDisallowable:n(p.costOfGoodsDisallowable),paymentsToSubcontractorsDisallowable:n(p.cisPaymentsDisallowable),wagesAndStaffCostsDisallowable:n(p.staffCostsDisallowable),carVanTravelExpensesDisallowable:n(p.travelCostsDisallowable),premisesRunningCostsDisallowable:n(p.premisesCostsDisallowable),maintenanceCostsDisallowable:n(p.repairsMaintenanceDisallowable),adminCostsDisallowable:n(p.officeCostsDisallowable),businessEntertainmentCostsDisallowable:n(p.businessEntertainmentDisallowable),advertisingCostsDisallowable:n(p.advertisingCostsDisallowable),interestOnBankOtherLoansDisallowable:n(p.interestLoansDisallowable),financeChargesDisallowable:n(p.financialChargesDisallowable),irrecoverableDebtsDisallowable:n(p.badDebtsDisallowable),professionalFeesDisallowable:n(p.professionalFeesDisallowable),depreciationDisallowable:n(p.depreciationDisallowable),otherExpensesDisallowable:n(p.otherExpensesDisallowable)})
  }
}

export function validateUkPropertyCumulativeAmounts(payload:ReturnType<typeof buildUkPropertyCumulativePayload>){
  const signed=new Set(['premisesRunningCosts','repairsAndMaintenance','financialCosts','professionalFees','costOfServices','other','travelCosts'])
  const verify=(obj:Record<string,unknown>,inExpenses=false):boolean=>Object.entries(obj).every(([key,value])=>{
    if(value&&typeof value==='object')return verify(value as Record<string,unknown>,false)
    if(typeof value!=='number'||!Number.isFinite(value))return false
    return value<=99999999999.99&&value>=(inExpenses&&signed.has(key)?-99999999999.99:0)&&Math.abs(value-Math.round(value*100)/100)<0.0000001
  })
  return verify(payload.ukProperty.income)&&verify(payload.ukProperty.expenses,true)
}

export function buildUkPropertyCumulativePayload(p:any){
  // Property Business API v6.0: detailed expenses are sent without consolidatedExpenses.
  // HMRC rejects a request that supplies both expense methods.
  const expenses:any={premisesRunningCosts:n(p.premisesRunningCosts??p.premisesCosts),repairsAndMaintenance:n(p.repairsMaintenance),financialCosts:n(p.financialCosts),professionalFees:n(p.professionalFees),costOfServices:n(p.costOfServices),other:n(p.otherCosts??p.otherExpenses),residentialFinancialCost:n(p.residentialFinancialCost),travelCosts:n(p.travelCosts),residentialFinancialCostsCarriedForward:n(p.carryForwardResidentialFinanceCost)}
  if(p.rentARoomRelief!==undefined)expenses.rentARoom={amountClaimed:n(p.rentARoomRelief)}
  return {fromDate:p.periodStart,toDate:p.periodEnd,ukProperty:{income:{premiumsOfLeaseGrant:n(p.leasePremiums),reversePremiums:n(p.reversePremiums),periodAmount:n(p.rentalIncome??p.rents),taxDeducted:n(p.ukTaxDeducted),otherIncome:n(p.otherPropertyIncome??p.otherIncome),rentARoom:{rentsReceived:n(p.rentARoomReceived)}},expenses}}
}

export function buildForeignPropertyCumulativePayload(p:any,taxYear?:string){
  const startYear=Number(String(taxYear||'').slice(0,4))
  const identifier=startYear>=2026?{propertyId:String(p.propertyId||'')}:{countryCode:String(p.countryCode||'FRA').toUpperCase()}
  const detailedExpenses=['premisesCosts','repairsMaintenance','financialCosts','professionalFees','costOfServices','travelCosts','otherExpenses'].reduce((sum,key)=>sum+n(p[key]),0)
  const consolidatedExpenses=detailedExpenses>0?detailedExpenses:n(p.propertyExpenses)
  return {fromDate:p.periodStart,toDate:p.periodEnd,foreignProperty:[{...identifier,income:{rentIncome:{rentAmount:n(p.rents)},foreignTaxCreditRelief:false,premiumsOfLeaseGrant:n(p.leasePremiums),otherPropertyIncome:n(p.otherIncome)},expenses:{consolidatedExpenses}}]}
}

export function cumulativeEndpoint(nino:string,businessId:string,taxYear:string){return `/individuals/business/self-employment/${encodeURIComponent(nino)}/${encodeURIComponent(businessId)}/cumulative/${encodeURIComponent(taxYear)}`}
export function ukPropertyCumulativeEndpoint(nino:string,businessId:string,taxYear:string){return `/individuals/business/property/uk/${encodeURIComponent(nino)}/${encodeURIComponent(businessId)}/cumulative/${encodeURIComponent(taxYear)}`}
export function foreignPropertyCumulativeEndpoint(nino:string,businessId:string,taxYear:string){return `/individuals/business/property/foreign/${encodeURIComponent(nino)}/${encodeURIComponent(businessId)}/cumulative/${encodeURIComponent(taxYear)}`}
