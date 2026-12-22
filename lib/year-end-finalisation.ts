export const YEAR_END_REVIEW_SECTIONS = [
  'adjustments',
  'tax-liability',
  'reliefs',
  'other-income',
  'state-benefits',
  'employment',
] as const

type Obligation = {
  business_id?: string | null
  period_start?: string | null
  period_end?: string | null
  status?: string | null
}

type Review = {
  section?: string | null
  status?: string | null
}

type CalculationEvidence = {
  calculation_id?: string | null
  acting_agent_id?: string | null
  created_at?: string | null
  request_summary?: { calculationType?: string | null } | null
}

export function finalDeclarationCalculationReady(trigger:CalculationEvidence|null,retrieval:CalculationEvidence|null,calculationId:string,actingAgentId:string|null){
  const triggerTime=Date.parse(String(trigger?.created_at||''))
  const retrievalTime=Date.parse(String(retrieval?.created_at||''))
  return Boolean(calculationId&&trigger?.request_summary?.calculationType==='intent-to-finalise'
    &&trigger.calculation_id===calculationId&&retrieval?.calculation_id===calculationId
    &&String(trigger.acting_agent_id||'')===String(actingAgentId||'')
    &&String(retrieval.acting_agent_id||'')===String(actingAgentId||'')
    &&Number.isFinite(triggerTime)&&Number.isFinite(retrievalTime)&&retrievalTime>=triggerTime)
}

export function taxYearFromDate(value:string){
  const [year,month,day]=String(value||'').split('-').map(Number)
  if(!Number.isFinite(year)||!Number.isFinite(month)||!Number.isFinite(day))return ''
  const start=month>4||(month===4&&day>=6)?year:year-1
  return `${start}-${String(start+1).slice(-2)}`
}

export function taxYearHasEnded(taxYear:string,now=new Date()){
  if(!/^20\d{2}-\d{2}$/.test(taxYear))return false
  const start=Number(taxYear.slice(0,4))
  return now.getTime()>=Date.UTC(start+1,3,6,0,0,0)
}

function periodIsDue(periodEnd:string|null|undefined,now:Date){
  const value=String(periodEnd||'')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false
  const [year,month,day]=value.split('-').map(Number)
  const eligibleAt=Date.UTC(year,month-1,day+1,0,0,0)
  return now.getTime()>=eligibleAt
}

export function yearEndFinalisationStatus({
  taxYear,
  businessIds,
  obligations,
  reviews,
  now=new Date(),
}:{
  taxYear:string
  businessIds:string[]
  obligations:Obligation[]
  reviews:Review[]
  now?:Date
}){
  const yearObligations=obligations.filter(row=>taxYearFromDate(String(row.period_start||''))===taxYear)
  const sourceIds=new Set(businessIds.map(id=>String(id||'').trim()).filter(Boolean))
  const coveredIds=new Set(yearObligations.map(row=>String(row.business_id||'').trim()).filter(Boolean))
  const missingSourceCount=[...sourceIds].filter(id=>!coveredIds.has(id)).length
  const unidentifiedSourceCount=businessIds.length-sourceIds.size
  const openObligations=yearObligations.filter(row=>String(row.status||'').toLowerCase()!=='fulfilled')
  const openCount=openObligations.length
  const dueCount=openObligations.filter(row=>periodIsDue(row.period_end,now)).length
  const notDueYetCount=openCount-dueCount
  const reviewMap=new Map(reviews.map(row=>[String(row.section||''),String(row.status||'')]))
  const completedReviewCount=YEAR_END_REVIEW_SECTIONS.filter(section=>
    ['reviewed','not_applicable'].includes(reviewMap.get(section)||'')
  ).length
  const ended=taxYearHasEnded(taxYear,now)
  const incomeSourcesReady=businessIds.length>0&&unidentifiedSourceCount===0
  const quarterlyReady=incomeSourcesReady&&missingSourceCount===0&&yearObligations.length>0&&openCount===0
  const reviewComplete=completedReviewCount===YEAR_END_REVIEW_SECTIONS.length
  const quarterlyBlocker=!quarterlyReady
    ? yearObligations.length===0||missingSourceCount>0||dueCount>0
      ? 'Due or missing quarterly obligations remain'
      : 'Future quarterly obligations are not due yet'
    : null
  const blockers=[
    !ended?'Tax year has not ended':null,
    !incomeSourcesReady?'HMRC income sources are missing identifiers or have not been retrieved':null,
    quarterlyBlocker,
    !reviewComplete?'Year end schedules have not all been reviewed':null,
  ].filter((value):value is string=>Boolean(value))

  return {
    canFinalise:blockers.length===0,
    blockers,
    ended,
    incomeSourcesReady,
    quarterlyReady,
    reviewComplete,
    yearObligationCount:yearObligations.length,
    missingSourceCount,
    openCount,
    dueCount,
    notDueYetCount,
    completedReviewCount,
  }
}
