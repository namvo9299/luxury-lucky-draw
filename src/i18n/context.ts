import { createContext } from 'react'
import type { Lang } from './translate'

export const LangContext = createContext<Lang>('en')
