import { useEffect, useState } from 'react'
import { AppLogic } from '@/components/App/App.logic'

export const useAccountDay = (timezone?: string) => {
  const [today, setToday] = useState(() => AppLogic.today(timezone))
  useEffect(() => {
    const update = () => setToday(AppLogic.today(timezone))
    const timer = window.setInterval(update, 15000)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [timezone])
  return today
}
