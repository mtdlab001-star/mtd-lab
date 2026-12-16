import './globals.css'
import './operator-hide.css'
import ClearWarningsOnRefresh from '@/app/components/ClearWarningsOnRefresh'
import AutoCollapseLongSections from '@/app/components/AutoCollapseLongSections'
import QuarterlyPreparationMode from '@/app/components/QuarterlyPreparationMode'
import QuarterlyDraftHydrator from '@/app/components/QuarterlyDraftHydrator'
import AIHelpWidget from '@/app/components/AIHelpWidget'
import ThemePicker from '@/app/components/ThemePicker'
import SupportTab from '@/app/components/SupportTab'

export const metadata = {
  title: 'MTD Lab',
  description: 'HMRC Making Tax Digital workspace',
  icons: {
    icon: '/mtd-lab-logo-exact.webp',
    shortcut: '/mtd-lab-logo-exact.webp',
    apple: '/mtd-lab-logo-exact.webp',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const themeScript = `try{var t=localStorage.getItem('mtd-lab:colour-theme');if(['midnight','ocean','forest'].includes(t)){document.documentElement.dataset.mtdTheme=t}else{localStorage.removeItem('mtd-lab:colour-theme')}}catch(e){}`
  return <html lang="en" data-mtd-theme="midnight" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:themeScript}} /></head><body><ClearWarningsOnRefresh /><AutoCollapseLongSections /><QuarterlyPreparationMode /><QuarterlyDraftHydrator />{children}<SupportTab /><ThemePicker /><AIHelpWidget /></body></html>
}
