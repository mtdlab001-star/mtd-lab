import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { YEAR_END_REVIEW_SECTIONS, finalDeclarationCalculationReady, taxYearHasEnded, yearEndFinalisationStatus } from '../lib/year-end-finalisation.ts'

const completedReviews=YEAR_END_REVIEW_SECTIONS.map(section=>({section,status:'reviewed'}))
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
    businessIds:['business-1'],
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
    businessIds:[],
    obligations:[],
    reviews:completedReviews.slice(0,-1),
    now:new Date('2027-04-06T00:00:00Z'),
  })
  assert.deepEqual(result.blockers,[
    'HMRC income sources are missing identifiers or have not been retrieved',
    'Due or missing quarterly obligations remain',
    'Year end schedules have not all been reviewed',
  ])
})

test('a due quarterly obligation blocks year end',()=>{
  const result=yearEndFinalisationStatus({
    taxYear:'2026-27',
    businessIds:['business-1'],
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
    businessIds:['business-1'],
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
    businessIds:['business-1'],
    obligations:fulfilledObligations,
    reviews:completedReviews,
    now:new Date('2027-04-06T00:00:00Z'),
  })
  assert.equal(result.canFinalise,true)
  assert.deepEqual(result.blockers,[])
  assert.equal(result.completedReviewCount,6)
})

test('each business must have quarterly obligations for the selected year',()=>{
  const result=yearEndFinalisationStatus({taxYear:'2026-27',businessIds:['business-1','business-2'],obligations:fulfilledObligations,reviews:completedReviews,now:new Date('2027-04-06T00:00:00Z')})
  assert.equal(result.canFinalise,false)
  assert.equal(result.missingSourceCount,1)
  assert.ok(result.blockers.includes('Due or missing quarterly obligations remain'))
})

test('unidentified sources and obligations without a business ID never unlock finalisation',()=>{
  const result=yearEndFinalisationStatus({taxYear:'2026-27',businessIds:['business-1',''],obligations:fulfilledObligations,reviews:completedReviews,now:new Date('2027-04-06T00:00:00Z')})
  assert.equal(result.canFinalise,false)
  assert.equal(result.incomeSourcesReady,false)
  const anonymous=yearEndFinalisationStatus({taxYear:'2026-27',businessIds:['business-1'],obligations:fulfilledObligations.map(({business_id,...row})=>row),reviews:completedReviews,now:new Date('2027-04-06T00:00:00Z')})
  assert.equal(anonymous.canFinalise,false)
})

test('unknown obligation status blocks finalisation even if all other periods are fulfilled',()=>{
  const result=yearEndFinalisationStatus({taxYear:'2026-27',businessIds:['business-1'],obligations:[...fulfilledObligations,{business_id:'business-1',period_start:'2026-04-06',period_end:'2027-04-05',status:null}],reviews:completedReviews,now:new Date('2027-04-06T00:00:00Z')})
  assert.equal(result.canFinalise,false)
})

test('final declaration requires the latest accepted intent-to-finalise calculation retrieved for the same actor',()=>{
  const trigger={calculation_id:'final-123',acting_agent_id:'agent-1',created_at:'2027-04-06T10:00:00Z',request_summary:{calculationType:'intent-to-finalise'}}
  const retrieval={calculation_id:'final-123',acting_agent_id:'agent-1',created_at:'2027-04-06T10:01:00Z'}
  assert.equal(finalDeclarationCalculationReady(trigger,retrieval,'final-123','agent-1'),true)
  assert.equal(finalDeclarationCalculationReady(trigger,retrieval,'different','agent-1'),false)
  assert.equal(finalDeclarationCalculationReady(trigger,retrieval,'final-123',null),false)
  assert.equal(finalDeclarationCalculationReady({...trigger,request_summary:{calculationType:'in-year'}},retrieval,'final-123','agent-1'),false)
  assert.equal(finalDeclarationCalculationReady(trigger,{...retrieval,created_at:'2027-04-06T09:59:00Z'},'final-123','agent-1'),false)
  assert.equal(finalDeclarationCalculationReady(trigger,null,'final-123','agent-1'),false)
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
  assert.match(trigger,/\.gte\('period_start',period\.from\)\.lte\('period_end',period\.to\)/)

  assert.match(declaration,/yearEndFinalisationStatus/)
  assert.match(declaration,/finalDeclarationCalculationReady\(trigger,retrieval,calculationId,actingAgentId\)/)
  assert.match(declaration,/if\(!readiness\.canFinalise\)/)
  assert.match(declaration,/select\('business_id,period_start,period_end,status'\)/)
  assert.match(declaration,/\.gte\('period_start',period\.from\)\.lte\('period_end',period\.to\)/)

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
