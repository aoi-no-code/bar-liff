'use client'

import { useEffect, useState } from 'react'
import { initLiff, isLiffInitialized, isInLiff, getProfile, getContext, getLiffError, type LiffProfile, type LiffContext } from './init'

interface UseLiffResult {
  isInitialized: boolean
  isInLiff: boolean
  profile: LiffProfile | null
  context: LiffContext | null
  error: Error | null
  loading: boolean
}

/**
 * LIFFの状態を管理するカスタムフック
 */
export function useLiff(liffId?: string): UseLiffResult {
  const [isInitialized, setIsInitialized] = useState(false)
  const [isInLiffClient, setIsInLiffClient] = useState(false)
  const [profile, setProfile] = useState<LiffProfile | null>(null)
  const [context, setContext] = useState<LiffContext | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined') {
      setLoading(false)
      return
    }

    // LIFF IDが提供されていない場合、環境変数から取得を試みる
    const liffIdToUse = liffId || process.env.NEXT_PUBLIC_LIFF_ID

    if (!liffIdToUse) {
      console.warn('LIFF ID is not provided. LIFF features will be disabled.')
      setLoading(false)
      return
    }

    // LIFF初期化
    initLiff(liffIdToUse)
      .then((success) => {
        if (success) {
          setIsInitialized(true)
          setIsInLiffClient(isInLiff())

          // プロフィール情報を取得
          getProfile().then(setProfile).catch(console.error)

          // コンテキスト情報を取得
          const ctx = getContext()
          setContext(ctx)
        } else {
          const liffError = getLiffError()
          setError(liffError || new Error('Failed to initialize LIFF'))
        }
      })
      .catch((err) => {
        console.error('LIFF initialization error:', err)
        setError(err instanceof Error ? err : new Error('Unknown error'))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [liffId])

  return {
    isInitialized,
    isInLiff: isInLiffClient,
    profile,
    context,
    error,
    loading,
  }
}
