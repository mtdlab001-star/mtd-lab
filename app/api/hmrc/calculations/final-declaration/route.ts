import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { hmrcApiBase } from '@/lib/hmrc'
import { getHmrcAccessTokenForActingCapacity } from '@/lib/hmrc-connection'
import { buildFraudHeaders } from '@/lib/hmrc-fraud'
import { hmrcAcceptHeader } from '@/lib/hmrc-api-versions'
import { isSameOriginRequest } from '@/lib/request-security'
import { agentCan } from '@/lib/agent-authorisation'
import { yearEndFinalisationStatus } from '@/lib/year-end-finalisation'
import { currentWorkspace } from '@/lib/workspace'
import { productionSubmissionBlocker } from '@/lib/hmrc-production'

function taxYearPeriod(taxYear:string){const startYear=Number(taxYear.slice(0,4));return {from:`${startYear}-04-06`,to:`${startYear+1}-04-05`}}

export async function POST(req:Request){
 if(!isSameOriginRequest(req))return new NextResponse('Invalid request origin',{status:403})
 const workspace=await currentWorkspace();if(!workspace)return new NextResponse('Accounting workspace access is not available',{status:403})
 const form=await req.formData();const taxpayerId=String(form.get('taxpayerId')||'demo');const taxYear=String(form.get('taxYear')||'');const calculationId=String(form.get('calculationId')||'');const actingAgentId=String(form.get('actingAgentId')||'').trim()||null;const declarationConfirmed=String(form.get('declarationConfirmed')||'')==='yes'
 const back=new URL(`/taxpayers/${encodeURIComponent(taxpayerId)}/calculations`,req.url);back.searchParams.set('taxYear',taxYear);if(calculationId)back.searchParams.set('calculationId',calculationId);if(actingAgentId)back.searchParams.set('actingAgentId',actingAgentId)
 if(!/^20\d{2}-\d{2}$/.test(taxYear)){back.searchParams.set('error','Select a valid HMRC tax year');return NextResponse.redirect(back,303)}
 if(!calculationId){back.searchParams.set('error','HMRC calculation ID is missing');return NextResponse.redirect(back,303)}
 if(!declarationConfirmed){back.searchParams.set('error','Confirm the declaration before submitting the Income Tax return');return NextResponse.redirect(back,303)}
 const productionBlocker=productionSubmissionBlocker();if(productionBlocker){back.searchParams.set('error',productionBlocker);return NextResponse.redirect(back,303)}
 const db=supabaseAdmin();const {data:taxpayer}=await db.from('taxpayers').select('nino,mtd_signup_status,mtd_exemption_status').eq('id',taxpayerId).eq('firm_id',workspace.firmId).maybeSingle();if(!taxpayer?.nino){back.searchParams.set('error','Taxpayer is not available in this accounting workspace or has no NINO');return NextResponse.redirect(back,303)}
 if(process.env.HMRC_ENVIRONMENT==='production'&&taxpayer.mtd_exemption_status==='approved'){back.searchParams.set('error','This client has an approved MTD exemption and must not be filed through MTD.');return NextResponse.redirect(back,303)}
 if(process.env.HMRC_ENVIRONMENT==='production'&&taxpayer.mtd_signup_status!=='signed_up'){back.searchParams.set('error','Confirm that this client is signed up for MTD before production filing.');return NextResponse.redirect(back,303)}
 if(actingAgentId){const allowed=await agentCan(taxpayerId,actingAgentId,'can_submit_final_declaration');if(!allowed){back.searchParams.set('error','The selected agent is not currently authorised to submit the Final Declaration for this taxpayer.');return NextResponse.redirect(back,303)}const {data:relationship}=await db.from('mtd_submission_audit').select('status,request_summary').eq('firm_id',workspace.firmId).eq('taxpayer_id',taxpayerId).eq('acting_agent_id',actingAgentId).eq('event_type','agent_relationship_check').order('created_at',{ascending:false}).limit(1).maybeSingle();if(relationship?.status!=='accepted'||relationship?.request_summary?.agentType!=='main'){back.searchParams.set('error','Only an agent with a current HMRC main-agent relationship check can submit the Final Declaration.');return NextResponse.redirect(back,303)}}
 const period=taxYearPeriod(taxYear)
 const [{data:businesses,error:businessError},{data:obligations,error:obligationError},{data:reviews,error:reviewError}]=await Promise.all([
  db.from('hmrc_businesses').select('business_id,raw').eq('firm_id',workspace.firmId).eq('taxpayer_id',taxpayerId),
  db.from('hmrc_obligations').select('business_id,period_start,period_end,status').eq('firm_id',workspace.firmId).eq('taxpayer_id',taxpayerId).gte('period_end',period.from).lte('period_end',period.to),
  db.from('mtd_year_end_reviews').select('section,status').eq('firm_id',workspace.firmId).eq('taxpayer_id',taxpayerId).eq('tax_year',taxYear),
 ])
 if(businessError||obligationError||reviewError){back.searchParams.set('error','Year end readiness checks are temporarily unavailable');return NextResponse.redirect(back,303)}
 const readiness=yearEndFinalisationStatus({taxYear,businesses:businesses||[],obligations:obligations||[],reviews:reviews||[]})
 if(!readiness.canFinalise){back.searchParams.set('error',`Final Declaration is blocked: ${readiness.blockers.join('. ')}.`);return NextResponse.redirect(back,303)}
 // Bind the declaration to a successfully retrieved intent-to-finalise calculation for this exact taxpayer, year and acting capacity.
 const calculationQuery=()=>db.from('mtd_submission_audit').select('event_type,status,request_summary,created_at').eq('firm_id',workspace.firmId).eq('taxpayer_id',taxpayerId).eq('tax_year',taxYear).eq('calculation_id',calculationId).eq('status','accepted')
 const scopedCalculation=actingAgentId?calculationQuery().eq('acting_agent_id',actingAgentId):calculationQuery().is('acting_agent_id',null)
 const {data:calculationEvidence,error:calculationEvidenceError}=await scopedCalculation.in('event_type',['tax_calculation_trigger','tax_calculation_retrieval'])
 const triggered=calculationEvidence?.find(row=>row.event_type==='tax_calculation_trigger'&&row.request_summary?.calculationType==='intent-to-finalise')
 const retrieved=calculationEvidence?.some(row=>row.event_type==='tax_calculation_retrieval'&&triggered&&row.created_at>=triggered.created_at)
 if(calculationEvidenceError||!triggered||!retrieved){back.searchParams.set('error','Request and retrieve an intent-to-finalise calculation for this taxpayer, tax year and acting capacity before declaring.');return NextResponse.redirect(back,303)}
 let token:string;try{token=await getHmrcAccessTokenForActingCapacity(taxpayerId,actingAgentId)}catch(e:any){back.searchParams.set('error',e.message||'HMRC connection is incomplete');return NextResponse.redirect(back,303)}
 const fraud=buildFraudHeaders(req,form,workspace.username);if(fraud.missing.length){back.searchParams.set('error',`Missing HMRC fraud prevention data: ${fraud.missing.join(', ')}`);return NextResponse.redirect(back,303)}
 const endpoint=`/individuals/calculations/${encodeURIComponent(taxpayer.nino)}/self-assessment/${encodeURIComponent(taxYear)}/${encodeURIComponent(calculationId)}/final-declaration`
 try{
  const res=await fetch(`${hmrcApiBase}${endpoint}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,Accept:hmrcAcceptHeader('individualCalculations'),...fraud.headers},cache:'no-store'})
  const text=await res.text();let payload:any={};try{payload=text?JSON.parse(text):{}}catch{payload={raw:text}}
  const correlationId=res.headers.get('x-correlationid')||res.headers.get('x-correlation-id')||''
  const {error:auditError}=await db.from('mtd_submission_audit').insert({firm_id:workspace.firmId,taxpayer_id:taxpayerId,tax_year:taxYear,event_type:'final_declaration',status:res.ok?'accepted':'rejected',calculation_id:calculationId,hmrc_correlation_id:correlationId||null,hmrc_status:res.status,acting_agent_id:actingAgentId,request_summary:{actingCapacity:actingAgentId?'agent':'direct',declarationConfirmed:true},response_summary:payload,response_payload:payload,created_at:new Date().toISOString()});if(auditError)console.error('Final Declaration audit failed',auditError.message)
  if(!res.ok){back.searchParams.set('error',payload?.message||payload?.code||`HMRC ${res.status}`);if(correlationId)back.searchParams.set('correlationId',correlationId);return NextResponse.redirect(back,303)}
  back.searchParams.set('submitted','1');if(correlationId)back.searchParams.set('correlationId',correlationId);return NextResponse.redirect(back,303)
 }catch(e:any){back.searchParams.set('error',e.message||'Could not submit the Income Tax return declaration');return NextResponse.redirect(back,303)}
}
