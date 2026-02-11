'use client'

import liff from '@line/liff'

export interface LiffProfile {
  userId: string
  displayName: string
  pictureUrl?: string
  statusMessage?: string
}

export interface LiffContext {
  type: 'utou' | 'room' | 'group' | 'square_chat' | 'external' | 'none'
  userId?: string
  utouId?: string
  roomId?: string
  groupId?: string
}

let liffInitialized = false
let liffError: Error | null = null

/**
 * LIFF SDKを初期化します
 * @param liffId LIFFアプリのID
 * @returns 初期化が成功したかどうか
 */
export async function initLiff(liffId: string): Promise<boolean> {
  if (liffInitialized) {
    return true
  }

  if (typeof window === 'undefined') {
    return false
  }

  try {
    await liff.init({ liffId })
    liffInitialized = true
    liffError = null
    return true
  } catch (error) {
    console.error('LIFF initialization failed:', error)
    liffError = error instanceof Error ? error : new Error('Unknown error')
    return false
  }
}

/**
 * LIFFが初期化されているかどうかを確認します
 */
export function isLiffInitialized(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  return liffInitialized
}

/**
 * LIFF環境で実行されているかどうかを確認します
 */
export function isInLiff(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  return liff.isInClient()
}

/**
 * LINEログインしているかどうかを確認します
 */
export function isLoggedIn(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  return liffInitialized && liff.isLoggedIn()
}

/**
 * LINEユーザーのプロフィール情報を取得します
 */
export async function getProfile(): Promise<LiffProfile | null> {
  if (!isLiffInitialized() || !isLoggedIn()) {
    return null
  }

  try {
    const profile = await liff.getProfile()
    return {
      userId: profile.userId,
      displayName: profile.displayName,
      pictureUrl: profile.pictureUrl,
      statusMessage: profile.statusMessage,
    }
  } catch (error) {
    console.error('Failed to get profile:', error)
    return null
  }
}

/**
 * LIFFコンテキスト（utou/room/group）を取得します
 */
export function getContext(): LiffContext | null {
  if (!isLiffInitialized()) {
    return null
  }

  try {
    const context = liff.getContext()
    if (!context) {
      return { type: 'none' }
    }

    return {
      type: context.type,
      userId: context.userId,
      utouId: context.utouId,
      roomId: context.roomId,
      groupId: context.groupId,
    }
  } catch (error) {
    console.error('Failed to get context:', error)
    return null
  }
}

/**
 * LIFFのエラー情報を取得します
 */
export function getLiffError(): Error | null {
  return liffError
}

/**
 * LIFFを閉じます（LINEアプリ内の場合のみ）
 */
export function closeWindow(): void {
  if (isInLiff() && isLiffInitialized()) {
    liff.closeWindow()
  }
}

/**
 * 外部ブラウザを開きます
 */
export function openWindow(url: string, external?: boolean): void {
  if (isLiffInitialized()) {
    liff.openWindow({ url, external })
  } else {
    window.open(url, external ? '_blank' : '_self')
  }
}
