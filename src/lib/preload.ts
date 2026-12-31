function canPreload() {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }).connection
  return !document.hidden && navigator.onLine && !connection?.saveData && !connection?.effectiveType?.includes("2g")
}

export function preloadWhenIdle(...steps: (() => Promise<void>)[]) {
  let cancelled = false
  let cancelTimer: () => void
  function schedule() {
    const step = steps.shift()
    if (!step || cancelled || !canPreload()) return
    const run = async () => {
      if (cancelled || !canPreload()) return
      try {
        await step()
      } catch {
        // A failed speculative import can be retried when the route opens.
      }
      schedule()
    }
    if (window.requestIdleCallback) {
      const idle = window.requestIdleCallback(run)
      cancelTimer = () => window.cancelIdleCallback(idle)
    } else {
      const timer = setTimeout(run, 500)
      cancelTimer = () => clearTimeout(timer)
    }
  }
  schedule()
  return () => {
    cancelled = true
    cancelTimer?.()
  }
}
