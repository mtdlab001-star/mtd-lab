import Link from 'next/link'
import {currentWorkspace} from '@/lib/workspace'
import {supabaseAdmin} from '@/lib/supabase-admin'
import SupportForm from './SupportForm'
import s from './support.module.css'

export const dynamic='force-dynamic'

const categoryLabels:Record<string,string>={access:'Account access','hmrc-connection':'HMRC connection','digital-records':'Digital records','quarterly-update':'Quarterly update','year-end':'Year end','billing':'Plan or billing',other:'Other'}

export default async function SupportPage(){
  const workspace=await currentWorkspace()
  let clients:any[]=[]
  let tickets:any[]=[]
  let profile:any=null
  let unavailable=''
  if(workspace){
    try{
      const db=supabaseAdmin()
      const [clientResult,ticketResult,profileResult]=await Promise.all([
        db.from('taxpayers').select('id,display_name,nino').eq('firm_id',workspace.firmId).is('archived_at',null).order('display_name'),
        db.from('support_tickets').select('ticket_number,category,subject,status,created_at').eq('firm_id',workspace.firmId).order('created_at',{ascending:false}).limit(10),
        db.from('app_users').select('full_name,email').eq('firm_id',workspace.firmId).eq('username',workspace.username).maybeSingle(),
      ])
      if(clientResult.error)throw clientResult.error
      if(ticketResult.error)throw ticketResult.error
      clients=clientResult.data||[]
      tickets=ticketResult.data||[]
      profile=profileResult.data
    }catch(error:any){unavailable=error?.message||'Support records are temporarily unavailable.'}
  }
  const username=workspace?.username||''
  const email=profile?.email||(username.includes('@')?username:'')
  const name=profile?.full_name||(email?email.split('@')[0].replace(/[._-]+/g,' '):username)

  return <div className="shell">
    <aside className="side"><div className="brand"><img className="brandLogo" src="/mtd-lab-logo-post-login.svg" alt="MTD Lab"/></div><div className="nav"><Link href="/">Home</Link><Link href="/taxpayers">Clients</Link><Link href="/billing">Plan and billing</Link><Link href="/agents">Team and access</Link><Link href="/taxpayers/sandbox">Sandbox test area</Link><Link className="navActive" href="/support">Support</Link></div><div className="operator">Operated by Glomaxel IT Service</div></aside>
    <main className="main">
      <div className="top"><div><h1 className="pageTitle">Support</h1><p className="muted">Get help with MTD Lab, HMRC connections, records and submissions.</p></div><Link className="btn btnSmall btnSecondary" href="/help">Help Centre</Link></div>
      <div className={s.intro}>
        <section className="panel"><span className="eyebrow">Before you submit</span><h2>Tell us what happened</h2><p className="muted">Include the page, tax year, approximate time and any correlation ID. Clear steps help us investigate more quickly.</p></section>
        <section className="panel"><span className="eyebrow">Urgent filing issue</span><h2>Check the deadline first</h2><p className="muted">A support request does not change an HMRC deadline. If a deadline is close, keep evidence of the problem and use the Help Centre guidance.</p></section>
      </div>
      {unavailable&&<div className="status statusError" style={{marginTop:18}}><strong>Support tickets are not available yet.</strong><div>{unavailable}</div></div>}
      <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><h2>Submit a support request</h2><p className="muted">Required fields are marked with an asterisk.</p></div></div>{workspace&&!unavailable?<SupportForm clients={clients} defaultName={name} defaultEmail={email}/>:<p className="empty">Support requests can be submitted when your workspace is available.</p>}</section>
      <section className="panel" style={{marginTop:18}}><div className="sectionHead"><div><h2>Your recent requests</h2><p className="muted">Use the reference number when following up.</p></div></div><div className="tableWrap"><table><thead><tr><th>Reference</th><th>Topic</th><th>Subject</th><th>Status</th><th>Submitted</th></tr></thead><tbody>{tickets.length?tickets.map(ticket=><tr key={ticket.ticket_number}><td className="mono">{ticket.ticket_number}</td><td>{categoryLabels[ticket.category]||ticket.category}</td><td>{ticket.subject}</td><td><span className={`statusPill ${ticket.status==='resolved'||ticket.status==='closed'?'statusDone':'statusOpen'}`}>{String(ticket.status).replace('-',' ')}</span></td><td>{new Date(ticket.created_at).toLocaleString('en-GB')}</td></tr>):<tr><td className="empty" colSpan={5}>{unavailable?'Requests cannot be loaded yet.':'No support requests have been submitted.'}</td></tr>}</tbody></table></div></section>
    </main>
  </div>
}
