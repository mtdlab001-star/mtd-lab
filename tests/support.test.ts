import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('support area creates tenant-scoped tickets without collecting secrets',()=>{
  const page=readFileSync('app/support/page.tsx','utf8')
  const form=readFileSync('app/support/SupportForm.tsx','utf8')
  const route=readFileSync('app/api/support/tickets/route.ts','utf8')
  const migration=readFileSync('supabase/migrations/018_support_tickets.sql','utf8')
  const attachmentMigration=readFileSync('supabase/migrations/019_support_ticket_attachments.sql','utf8')
  assert.match(page,/Submit a support request/)
  assert.match(page,/eq\('firm_id',workspace\.firmId\)/)
  assert.match(form,/Do not include passwords/)
  assert.match(route,/isSameOriginRequest/)
  assert.match(route,/taxpayerBelongsToWorkspace/)
  assert.match(route,/firm_id:workspace\.firmId/)
  assert.match(route,/req\.formData\(\)/)
  assert.match(route,/matchesDeclaredType/)
  assert.match(route,/mtd-support-attachments/)
  assert.match(migration,/enable row level security/)
  assert.match(migration,/revoke all on public\.support_tickets/)
  assert.match(form,/Drag and drop files here or browse files/)
  assert.match(form,/const formElement=event\.currentTarget/)
  assert.match(form,/formElement\.reset\(\)/)
  assert.doesNotMatch(form,/event\.currentTarget\.reset\(\)/)
  assert.match(attachmentMigration,/public=false/)
  assert.match(attachmentMigration,/support_ticket_attachments/)
  assert.match(attachmentMigration,/revoke all on public\.support_ticket_attachments/)
})
