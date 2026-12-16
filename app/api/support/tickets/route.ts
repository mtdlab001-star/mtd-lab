import {NextResponse} from 'next/server'
import {isSameOriginRequest} from '@/lib/request-security'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {currentWorkspace,taxpayerBelongsToWorkspace} from '@/lib/workspace'

const categories=new Set(['access','hmrc-connection','digital-records','quarterly-update','year-end','billing','other'])

function clean(value:unknown,max:number){
  return String(value||'').trim().replace(/\u0000/g,'').slice(0,max)
}

function ticketNumber(){
  const day=new Date().toISOString().slice(0,10).replace(/-/g,'')
  return `MTD-${day}-${crypto.randomUUID().slice(0,8).toUpperCase()}`
}

export async function POST(req:Request){
  if(!isSameOriginRequest(req))return NextResponse.json({error:'Invalid request origin.'},{status:403})
  try{
    const workspace=await currentWorkspace()
    if(!workspace)return NextResponse.json({error:'Your MTD Lab session is not available.'},{status:403})
    const body=await req.json()
    const contactName=clean(body?.contactName,120)
    const contactEmail=clean(body?.contactEmail,254).toLowerCase()
    const category=clean(body?.category,40)
    const subject=clean(body?.subject,160)
    const description=clean(body?.description,5000)
    const taxpayerId=clean(body?.taxpayerId,200)
    const taxYear=clean(body?.taxYear,7)
    const pageUrl=clean(body?.pageUrl,500)
    if(!contactName)return NextResponse.json({error:'Enter your name.'},{status:400})
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))return NextResponse.json({error:'Enter a valid contact email address.'},{status:400})
    if(!categories.has(category))return NextResponse.json({error:'Choose what you need help with.'},{status:400})
    if(subject.length<5)return NextResponse.json({error:'Enter a subject of at least 5 characters.'},{status:400})
    if(description.length<20)return NextResponse.json({error:'Describe the problem in at least 20 characters.'},{status:400})
    if(taxYear&&!/^20\d{2}-\d{2}$/.test(taxYear))return NextResponse.json({error:'Enter the tax year as 2026-27.'},{status:400})
    if(taxpayerId&&!(await taxpayerBelongsToWorkspace(taxpayerId,workspace)))return NextResponse.json({error:'The selected client is not available in this workspace.'},{status:400})
    const number=ticketNumber()
    const {error}=await supabaseAdmin().from('support_tickets').insert({
      ticket_number:number,
      firm_id:workspace.firmId,
      submitted_by:workspace.username,
      contact_name:contactName,
      contact_email:contactEmail,
      category,
      subject,
      description,
      taxpayer_id:taxpayerId||null,
      tax_year:taxYear||null,
      page_url:pageUrl||null,
    })
    if(error)throw error
    return NextResponse.json({success:true,ticketNumber:number})
  }catch(error){
    console.error('Support ticket could not be created',error)
    return NextResponse.json({error:'Your support request could not be submitted. Please try again.'},{status:500})
  }
}
