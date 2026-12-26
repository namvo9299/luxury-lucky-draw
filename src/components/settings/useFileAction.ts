import { useState } from 'react'

/** Busy and error state of a field that stores or removes a file. The action resolves with an error text, if any. */
export function useFileAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const run = async (action: () => Promise<string | undefined>) => {
    setBusy(true)
    setError(undefined)
    try {
      setError(await action())
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}
