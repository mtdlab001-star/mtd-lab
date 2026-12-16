import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('support area creates tenant-scoped tickets without collecting secrets',()=>{
  const page=readFileSync('app/support/page.tsx','utf8')
  const form=readFileSync('app/support/SupportForm.tsx','utf8')
  const route=readFileSync('app/api/support/tickets/route.ts','utf8')
  const migration=readFileSync('supabase/migrations/018_support_tickets.sql','utf8')
  assert.match(page,/Submit a support request/)
  assert.match(page,/eq\('firm_id',workspace\.firmId\)/)
  assert.match(form,/Do not include passwords/)
  assert.match(route,/isSameOriginRequest/)
  assert.match(route,/taxpayerBelongsToWorkspace/)
  assert.match(route,/firm_id:workspace\.firmId/)
  assert.match(migration,/enable row level security/)
  assert.match(migration,/revoke all on public\.support_tickets/)
})
