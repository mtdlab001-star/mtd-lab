import { NextResponse } from 'next/server'
import { hmrcApiVersionSnapshot } from '@/lib/hmrc-api-versions'
import { december2026FeatureEnabled } from '@/lib/hmrc-compatibility'
import { currentWorkspace } from '@/lib/workspace'

export async function GET(){
  const workspace=await currentWorkspace()
  if(!workspace)return new NextResponse('Accounting workspace access is not available',{status:403})
  return NextResponse.json({
    checkedAt:new Date().toISOString(),
    environment:process.env.HMRC_ENVIRONMENT||'sandbox',
    automaticProductionUpgrade:false,
    compatibilityBaseline:'2026-12-15',
    verification:'Configured version registry and December release gates, not a live HMRC endpoint acceptance test',
    december2026ProductionFeaturesEnabled:process.env.HMRC_ENVIRONMENT==='production' && december2026FeatureEnabled(),
    productionControlledFeatures:['firstYearAllowanceOnPlantAndMachinery','taxRefundedOrSetOff','Other Income v3'],
    versions:hmrcApiVersionSnapshot(),
  },{
    headers:{'Cache-Control':'no-store'}
  })
}
