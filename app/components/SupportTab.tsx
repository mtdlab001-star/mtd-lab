import Link from 'next/link'

export default function SupportTab(){
  return <Link className="supportTab" href="/support" aria-label="Open MTD Lab support">
    <span aria-hidden="true">?</span>
    <b>Support</b>
  </Link>
}
