import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { YEAR_END_REVIEW_SECTIONS, taxYearHasEnded, yearEndFinalisationStatus } from '../lib/year-end-finalisation.ts'

const completedReviews=YEAR_END_REVIEW_SECTIONS.map(section=>({section,status:'reviewed'}))
const business={business_id:'business-1'}
const fulfilledObligations=[
  {business_id:'business-1',period_start:'2026-04-06',period_end:'2026-07-05',status:'fulfilled'},
  {business_id:'business-1',period_start:'2026-04-06',period_end:'2026-10-05',status:'fulfilled'},
  {business_id:'business-1',period_start:'2026-04-06',period_end:'2027-01-05',status:'fulfilled'},
  {business_id:'business-1',period_start:'2026-04-06',period_end:'2027-04-05',status:'fulfilled'},
]

test('tax year finalisation starts on 6 April after the selected year',()=>{
  assert.equal(taxYearHasEnded('2026-27',new Date('2027-04-05T23:59:59.999Z')),false)
  assert.equal(taxYearHasEnded('2026-27',new Date('2027-04-06T00:00:00.000Z')),true)
})

test('year end remains blocked before the tax year ends',()=>{
  const result=yearEndFinalisationStatus({
    taxYear:'2026-27',
    businesses:[business],
    obligations:fulfilledObligations,
    reviews:completedReviews,
    now:new Date('2026-08-30T00:00:00Z'),
  })
  assert.equal(result.canFinalise,false)
  assert.deepEqual(result.blockers,['Tax year has not ended'])
})

test('year end requires income sources, obligations and all controlled reviews',()=>{
  const result=yearEndFinalisationStatus({
    taxYear:'2026-27',
    businesses:[],
    obligations:[],
    reviews:completedReviews.slice(0,-1),
    now:new Date('2027-04-06T00:00:00Z'),
  })
  assert.deepEqual(result.blockers,[
    'No HMRC income sources found',
    'Due or missing quarterly obligations remain',
    'Year end schedules have not all been reviewed',
  ])
})

test('a due quarterly obligation blocks year end',()=>{
  const result=yearEndFinalisationStatus({
    taxYear:'2026-27',
    businesses:[business],
    obligations:[...fulfilledObligations,{business_id:'business-1',period_start:'2026-04-06',period_end:'2027-04-05',status:'open'}],
    reviews:completedReviews,
    now:new Date('2027-04-06T00:00:00Z'),
  })
  assert.equal(result.canFinalise,false)
  assert.equal(result.openCount,1)
  assert.ok(result.blockers.includes('Due or missing quarterly obligations remain'))
})

test('future quarterly obligations remain not due until their period has fully ended',()=>{
  const result=yearEndFinalisationStatus({
    taxYear:'2026-27',
    businesses:[business],
    obligations:[
      {business_id:'business-1',period_start:'2026-04-06',period_end:'2026-07-05',status:'fulfilled'},
      {business_id:'business-1',period_start:'2026-04-06',period_end:'2026-10-05',status:'open'},
    ],
    reviews:completedReviews,
    now:new Date('2026-10-05T23:59:59.999Z'),
  })
  assert.equal(result.dueCount,0)
  assert.equal(result.notDueYetCount,1)
  assert.ok(result.blockers.includes('Future quarterly obligations are not due yet'))
})

test('year end becomes ready only when every server condition is satisfied',()=>{
  const result=yearEndFinalisationStatus({
    taxYear:'2026-27',
    businesses:[business,{business_id:'business-2'},{business_id:'business-3'}],
    obligations:[...fulfilledObligations,...fulfilledObligations.map(o=>({...o,business_id:'business-2'})),...fulfilledObligations.map(o=>({...o,business_id:'business-3'}))],
    reviews:completedReviews,
    now:new Date('2027-04-06T00:00:00Z'),
  })
  assert.equal(result.canFinalise,true)
  assert.deepEqual(result.blockers,[])
  assert.equal(result.completedReviewCount,6)
})

test('intent to finalise and Final Declaration routes enforce the shared server gate',()=>{
  const trigger=readFileSync('app/api/hmrc/calculations/trigger/route.ts','utf8')
  const declaration=readFileSync('app/api/hmrc/calculations/final-declaration/route.ts','utf8')
  const calculationPage=readFileSync('app/taxpayers/[id]/calculations/page.tsx','utf8')

  assert.match(trigger,/calculationType==='intent-to-finalise'/)
  assert.match(trigger,/yearEndFinalisationStatus/)
  assert.match(trigger,/if\(!readiness\.canFinalise\)/)
  assert.ok(trigger.indexOf('if(!readiness.canFinalise)')<trigger.indexOf('let token:string'))
  assert.match(trigger,/select\('business_id,period_start,period_end,status'\)/)
  assert.match(trigger,/\.gte\('period_end',period\.from\)\.lte\('period_end',period\.to\)/)

  assert.match(declaration,/yearEndFinalisationStatus/)
  assert.match(declaration,/if\(!readiness\.canFinalise\)/)
  assert.match(declaration,/select\('business_id,period_start,period_end,status'\)/)
  assert.match(declaration,/\.gte\('period_end',period\.from\)\.lte\('period_end',period\.to\)/)

  assert.match(calculationPage,/!readiness\.canFinalise/)
  assert.match(calculationPage,/select\('business_id,period_start,period_end,status'\)/)
})

test('end of year checklist recognises an accepted HMRC calculation retrieval',()=>{
  const page=readFileSync('app/taxpayers/[id]/end-of-year/page.tsx','utf8')

  assert.match(page,/eq\('event_type','tax_calculation_retrieval'\)/)
  assert.match(page,/eq\('status','accepted'\)/)
  assert.match(page,/calculationReady\?'Retrieved':'Required'/)
  assert.doesNotMatch(page,/<span className="statusPill statusOpen">Required<\/span>/)
})

test('one fulfilled business cannot satisfy another business finalisation',()=>{
  const result=yearEndFinalisationStatus({taxYear:'2026-27',businesses:[business,{business_id:'business-2'}],obligations:fulfilledObligations,reviews:completedReviews,now:new Date('2027-04-06')})
  assert.equal(result.canFinalise,false)
  assert.deepEqual(result.missingBusinessIds,['business-2'])
})
test('calendar-period obligations belong to the year of their end date',()=>{
  const obligations=fulfilledObligations.map((o,i)=>({...o,period_start:'2026-04-01',period_end:['2026-06-30','2026-09-30','2026-12-31','2027-03-31'][i]}))
  assert.equal(yearEndFinalisationStatus({taxYear:'2026-27',businesses:[business],obligations,reviews:completedReviews,now:new Date('2027-04-06')}).canFinalise,true)
})
test('unknown status and missing business IDs cannot pass finalisation',()=>{
  for(const row of [{...fulfilledObligations[0],status:'unknown'},{...fulfilledObligations[0],business_id:null}]){
    assert.equal(yearEndFinalisationStatus({taxYear:'2026-27',businesses:[business],obligations:[...fulfilledObligations,row],reviews:completedReviews,now:new Date('2027-04-06')}).canFinalise,false)
  }
})

test('duplicates cannot disguise missing periods for a full-year business',()=>{
  const result=yearEndFinalisationStatus({taxYear:'2026-27',businesses:[business],obligations:[...fulfilledObligations.slice(0,3),fulfilledObligations[0]],reviews:completedReviews,now:new Date('2027-04-06')})
  assert.equal(result.canFinalise,false)
  assert.deepEqual(result.incompleteBusinessIds,['business-1'])
})
