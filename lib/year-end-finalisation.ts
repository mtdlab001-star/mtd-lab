export const YEAR_END_REVIEW_SECTIONS = [
  'adjustments',
  'tax-liability',
  'reliefs',
  'other-income',
  'state-benefits',
  'employment',
] as const

type Business = { business_id?: string | null; raw?: Record<string, unknown> | null }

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
  businesses,
  obligations,
  reviews,
  now=new Date(),
}:{
  taxYear:string
  businesses:Business[]
  obligations:Obligation[]
  reviews:Review[]
  now?:Date
}){
  const yearObligations=obligations.filter(row=>taxYearFromDate(String(row.period_end||''))===taxYear)
  const openObligations=yearObligations.filter(row=>String(row.status||'').toLowerCase()==='open')
  const openCount=openObligations.length
  const dueCount=openObligations.filter(row=>periodIsDue(row.period_end,now)).length
  const notDueYetCount=openCount-dueCount
  const reviewMap=new Map(reviews.map(row=>[String(row.section||''),String(row.status||'')]))
  const completedReviewCount=YEAR_END_REVIEW_SECTIONS.filter(section=>
    ['reviewed','not_applicable'].includes(reviewMap.get(section)||'')
  ).length
  const ended=taxYearHasEnded(taxYear,now)
  const yearStart=Number(taxYear.slice(0,4))
  const date=(business:Business,keys:string[])=>keys.map(key=>business.raw?.[key]).find((value):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value))
  const relevant=businesses.filter(b=>{
    const start=date(b,['commencementDate','startDate','businessStartDate','incomeSourceStartDate'])
    const end=date(b,['cessationDate','endDate','businessEndDate','incomeSourceEndDate'])
    return (!start||start<=`${yearStart+1}-04-05`)&&(!end||end>=`${yearStart}-04-01`)
  })
  const ids=new Set(relevant.map(b=>String(b.business_id||'').trim()))
  const incomeSourcesReady=ids.size>0&&!ids.has('')
  const missingBusinessIds=[...ids].filter(id=>!yearObligations.some(row=>row.business_id===id))
  const unknownObligations=yearObligations.filter(row=>!ids.has(String(row.business_id||''))||!['open','fulfilled'].includes(String(row.status||'').toLowerCase()))
  // The standard and calendar-quarter end dates differ. For a full-year source,
  // a single fulfilled row is insufficient: require all four distinct periods.
  // Lifecycle-limited sources rely on the retrieved obligation schedule.
  const incompleteBusinessIds=ended?relevant.filter(b=>{
    const start=date(b,['commencementDate','startDate','businessStartDate','incomeSourceStartDate'])
    const end=date(b,['cessationDate','endDate','businessEndDate','incomeSourceEndDate'])
    if((start&&start>`${yearStart}-04-01`)||(end&&end<`${yearStart+1}-04-05`))return false
    const ends=new Set(yearObligations.filter(row=>row.business_id===b.business_id).map(row=>row.period_end))
    const standard=[`${yearStart}-07-05`,`${yearStart}-10-05`,`${yearStart+1}-01-05`,`${yearStart+1}-04-05`]
    const calendar=[`${yearStart}-06-30`,`${yearStart}-09-30`,`${yearStart}-12-31`,`${yearStart+1}-03-31`]
    return !standard.every(d=>ends.has(d))&&!calendar.every(d=>ends.has(d))
  }).map(b=>String(b.business_id||'')):[]
  const quarterlyReady=incomeSourcesReady&&incompleteBusinessIds.length===0&&missingBusinessIds.length===0&&unknownObligations.length===0&&yearObligations.length>0&&openCount===0
  const reviewComplete=completedReviewCount===YEAR_END_REVIEW_SECTIONS.length
  const quarterlyBlocker=!quarterlyReady
    ? !incomeSourcesReady||missingBusinessIds.length>0||incompleteBusinessIds.length>0||unknownObligations.length>0||yearObligations.length===0||dueCount>0
      ? 'Due or missing quarterly obligations remain'
      : 'Future quarterly obligations are not due yet'
    : null
  const blockers=[
    !ended?'Tax year has not ended':null,
    !incomeSourcesReady?'No HMRC income sources found':null,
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
    openCount,
    dueCount,
    notDueYetCount,
    completedReviewCount,
    missingBusinessIds,
    incompleteBusinessIds,
    unknownObligationCount:unknownObligations.length,
  }
}
