import {NextResponse} from 'next/server'
import {isSameOriginRequest} from '@/lib/request-security'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {currentWorkspace,taxpayerBelongsToWorkspace} from '@/lib/workspace'

const categories=new Set(['access','hmrc-connection','digital-records','quarterly-update','year-end','billing','other'])
const allowedFiles=new Set(['application/pdf','image/jpeg','image/png','image/webp'])
const supportRecipient=process.env.SUPPORT_NOTIFICATION_EMAIL||'mtdlab001@gmail.com'

function clean(value:unknown,max:number){
  return String(value||'').trim().replace(/\u0000/g,'').slice(0,max)
}

function ticketNumber(){
  const day=new Date().toISOString().slice(0,10).replace(/-/g,'')
  return `MTD-${day}-${crypto.randomUUID().slice(0,8).toUpperCase()}`
}

function safeName(value:string){
  return value.normalize('NFKC').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(-120)||'attachment'
}

function matchesDeclaredType(bytes:Uint8Array,type:string){
  if(type==='application/pdf')return bytes.length>=5&&bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2d
  if(type==='image/jpeg')return bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff
  if(type==='image/png')return bytes.length>=8&&bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47&&bytes[4]===0x0d&&bytes[5]===0x0a&&bytes[6]===0x1a&&bytes[7]===0x0a
  if(type==='image/webp')return bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'
  return false
}

function escapeHtml(value:string){
  return value.replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]||character))
}

async function sendSupportNotification(input:{
  ticketNumber:string
  contactName:string
  contactEmail:string
  category:string
  subject:string
  description:string
  submittedBy:string
  firmId:string
  taxpayerId:string
  taxYear:string
  pageUrl:string
  attachments:File[]
}){
  const apiKey=process.env.RESEND_API_KEY
  if(!apiKey){
    console.warn('Support email notification skipped because RESEND_API_KEY is not configured')
    return false
  }
  const attachmentSummary=input.attachments.length
    ?input.attachments.map(file=>`${file.name} (${Math.ceil(file.size/1024)} KB)`).join(', ')
    :'None'
  const rows=[
    ['Reference',input.ticketNumber],
    ['Submitted by',`${input.contactName} (${input.contactEmail})`],
    ['MTD Lab user',input.submittedBy],
    ['Firm ID',input.firmId],
    ['Category',input.category],
    ['Subject',input.subject],
    ['Affected client',input.taxpayerId||'Not specified'],
    ['Tax year',input.taxYear||'Not specified'],
    ['Page or area',input.pageUrl||'Not specified'],
    ['Private attachments',attachmentSummary],
  ]
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',
    headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
    body:JSON.stringify({
      from:process.env.SUPPORT_FROM_EMAIL||'MTD Lab Support <onboarding@resend.dev>',
      to:[supportRecipient],
      reply_to:input.contactEmail,
      subject:`MTD Lab support request ${input.ticketNumber}: ${input.subject}`,
      html:`<h2>New MTD Lab support request</h2><table>${rows.map(([label,value])=>`<tr><th align="left" valign="top">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join('')}</table><h3>Description</h3><p>${escapeHtml(input.description).replace(/\n/g,'<br>')}</p><p>Any uploaded files remain in MTD Lab's private support storage and are not attached to this email.</p>`,
    }),
  })
  if(!response.ok){
    console.error('Support email notification failed',response.status,await response.text())
    return false
  }
  return true
}

export async function POST(req:Request){
  if(!isSameOriginRequest(req))return NextResponse.json({error:'Invalid request origin.'},{status:403})
  try{
    const workspace=await currentWorkspace()
    if(!workspace)return NextResponse.json({error:'Your MTD Lab session is not available.'},{status:403})
    const body=await req.formData()
    const contactName=clean(body.get('contactName'),120)
    const contactEmail=clean(body.get('contactEmail'),254).toLowerCase()
    const category=clean(body.get('category'),40)
    const subject=clean(body.get('subject'),160)
    const description=clean(body.get('description'),5000)
    const taxpayerId=clean(body.get('taxpayerId'),200)
    const taxYear=clean(body.get('taxYear'),7)
    const pageUrl=clean(body.get('pageUrl'),500)
    const attachments=body.getAll('attachments').filter((item):item is File=>item instanceof File&&item.size>0)
    if(!contactName)return NextResponse.json({error:'Enter your name.'},{status:400})
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))return NextResponse.json({error:'Enter a valid contact email address.'},{status:400})
    if(!categories.has(category))return NextResponse.json({error:'Choose what you need help with.'},{status:400})
    if(subject.length<5)return NextResponse.json({error:'Enter a subject of at least 5 characters.'},{status:400})
    if(description.length<20)return NextResponse.json({error:'Describe the problem in at least 20 characters.'},{status:400})
    if(taxYear&&!/^20\d{2}-\d{2}$/.test(taxYear))return NextResponse.json({error:'Enter the tax year as 2026-27.'},{status:400})
    if(taxpayerId&&!(await taxpayerBelongsToWorkspace(taxpayerId,workspace)))return NextResponse.json({error:'The selected client is not available in this workspace.'},{status:400})
    if(attachments.length>3)return NextResponse.json({error:'Attach no more than 3 files.'},{status:400})
    for(const file of attachments){
      if(file.size>10_000_000)return NextResponse.json({error:'Each attachment must be no larger than 10 MB.'},{status:400})
      if(!allowedFiles.has(file.type))return NextResponse.json({error:'Attachments must be PDF, JPEG, PNG or WebP files.'},{status:400})
      const header=new Uint8Array((await file.slice(0,16).arrayBuffer()))
      if(!matchesDeclaredType(header,file.type))return NextResponse.json({error:`${file.name} does not match its declared file type.`},{status:400})
    }
    const number=ticketNumber()
    const db=supabaseAdmin()
    const {data:ticket,error}=await db.from('support_tickets').insert({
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
    }).select('id').single()
    if(error)throw error
    const uploaded:string[]=[]
    try{
      for(const file of attachments){
        const objectPath=`${workspace.firmId}/${ticket.id}/${crypto.randomUUID()}-${safeName(file.name)}`
        const buffer=await file.arrayBuffer()
        const {error:uploadError}=await db.storage.from('mtd-support-attachments').upload(objectPath,buffer,{contentType:file.type,upsert:false,cacheControl:'3600'})
        if(uploadError)throw uploadError
        uploaded.push(objectPath)
        const {error:metadataError}=await db.from('support_ticket_attachments').insert({ticket_id:ticket.id,firm_id:workspace.firmId,object_path:objectPath,file_name:file.name,mime_type:file.type,file_size:file.size})
        if(metadataError)throw metadataError
      }
    }catch(uploadError){
      if(uploaded.length)await db.storage.from('mtd-support-attachments').remove(uploaded)
      await db.from('support_tickets').delete().eq('id',ticket.id).eq('firm_id',workspace.firmId)
      throw uploadError
    }
    const notificationSent=await sendSupportNotification({
      ticketNumber:number,
      contactName,
      contactEmail,
      category,
      subject,
      description,
      submittedBy:workspace.username,
      firmId:workspace.firmId,
      taxpayerId,
      taxYear,
      pageUrl,
      attachments,
    })
    return NextResponse.json({success:true,ticketNumber:number,attachmentCount:attachments.length,notificationSent})
  }catch(error){
    console.error('Support ticket could not be created',error)
    return NextResponse.json({error:'Your support request could not be submitted. Please try again.'},{status:500})
  }
}
