'use client'

import {FormEvent,useState} from 'react'
import {useRouter} from 'next/navigation'
import s from './support.module.css'

type ClientOption={id:string;display_name:string;nino?:string|null}

export default function SupportForm({clients,defaultName,defaultEmail}:{clients:ClientOption[];defaultName:string;defaultEmail:string}){
  const router=useRouter()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [ticket,setTicket]=useState('')

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    setBusy(true);setError('');setTicket('')
    const form=new FormData(event.currentTarget)
    const payload=Object.fromEntries(form.entries())
    try{
      const response=await fetch('/api/support/tickets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
      const result=await response.json()
      if(!response.ok)throw new Error(result.error||'Your support request could not be submitted.')
      setTicket(result.ticketNumber)
      event.currentTarget.reset()
      router.refresh()
    }catch(caught){setError(caught instanceof Error?caught.message:'Your support request could not be submitted.')}
    finally{setBusy(false)}
  }

  return <form className={s.form} onSubmit={submit}>
    {ticket&&<div className="status statusSuccess" role="status"><strong>Support request received</strong><div>Your reference is <span className="mono">{ticket}</span>. Keep this number for follow-up.</div></div>}
    {error&&<div className="status statusError" role="alert"><strong>Check your request</strong><div>{error}</div></div>}
    <div className={s.grid}>
      <label>Your name <span>*</span><input className="inputField" name="contactName" defaultValue={defaultName} maxLength={120} required autoComplete="name"/></label>
      <label>Contact email <span>*</span><input className="inputField" name="contactEmail" defaultValue={defaultEmail} maxLength={254} required type="email" autoComplete="email"/></label>
      <label>What do you need help with? <span>*</span><select className="selectField" name="category" defaultValue="" required><option value="" disabled>Choose a topic</option><option value="access">Signing in or account access</option><option value="hmrc-connection">HMRC connection or authorisation</option><option value="digital-records">Digital records or imports</option><option value="quarterly-update">Quarterly update</option><option value="year-end">Year end or tax calculation</option><option value="billing">Plan or billing</option><option value="other">Something else</option></select></label>
      <label>Affected client <span className={s.optional}>Optional</span><select className="selectField" name="taxpayerId" defaultValue=""><option value="">No specific client</option>{clients.map(client=><option key={client.id} value={client.id}>{client.display_name}{client.nino?` · ${client.nino}`:''}</option>)}</select></label>
      <label>Tax year <span className={s.optional}>Optional</span><select className="selectField" name="taxYear" defaultValue=""><option value="">Not applicable</option><option>2026-27</option><option>2027-28</option><option>2028-29</option></select></label>
      <label>Page or area <span className={s.optional}>Optional</span><input className="inputField" name="pageUrl" maxLength={500} placeholder="For example, Quarterly Updates"/></label>
      <label className={s.full}>Subject <span>*</span><input className="inputField" name="subject" minLength={5} maxLength={160} required placeholder="Briefly describe the issue"/></label>
      <label className={s.full}>Description <span>*</span><textarea className="inputField" name="description" minLength={20} maxLength={5000} required rows={8} placeholder="Tell us what you were trying to do, what happened, and any message or correlation ID shown."/></label>
    </div>
    <div className={s.safety}><strong>Protect your account and clients</strong><p>Do not include passwords, Government Gateway credentials, access tokens, bank details or full client records. You can describe an error without sharing those details.</p></div>
    <div className={s.actions}><button className="btn" type="submit" disabled={busy}>{busy?'Submitting…':'Submit support request'}</button><a className="btn btnSecondary" href="/help">Search the Help Centre first</a></div>
  </form>
}
