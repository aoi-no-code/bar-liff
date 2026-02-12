'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Store, Layout, SeatWithStatus, SeatStatusType } from '@/types/database'

interface AdminStoreLayoutClientProps {
  store: Store
  layout: Layout
  initialSeats: SeatWithStatus[]
}

const STATUS_OPTIONS: SeatStatusType[] = ['available', 'occupied', 'reserved', 'cleaning']

const STATUS_COLORS: Record<SeatStatusType, string> = {
  available: 'bg-green-500',
  occupied: 'bg-red-500',
  reserved: 'bg-yellow-500',
  cleaning: 'bg-blue-500',
}

const STATUS_LABELS: Record<SeatStatusType, string> = {
  available: '空き',
  occupied: '使用中',
  reserved: '予約',
  cleaning: '清掃中',
}

/** カウンター席は code が C 始まり（LayoutEditor の getSeatType と同一ルール） */
const isCounterSeat = (seat: { code: string }) => seat.code.startsWith('C')

export default function AdminStoreLayoutClient({
  store,
  layout,
  initialSeats,
}: AdminStoreLayoutClientProps) {
  const [seats, setSeats] = useState<SeatWithStatus[]>(initialSeats)
  const [selectedSeat, setSelectedSeat] = useState<SeatWithStatus | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [imageScale, setImageScale] = useState({ scaleX: 1, scaleY: 1, scaleForSize: 1, offsetX: 0, offsetY: 0 })
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const supabase = createClient()

  // メニュー外クリックで閉じる
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('click', handleClickOutside)
    }
    return () => document.removeEventListener('click', handleClickOutside)
  }, [menuOpen])

  // 画像のスケールとオフセットを計算
  useEffect(() => {
    const updateImageScale = () => {
      if (imageRef.current && containerRef.current && layout.image_url) {
        // 少し遅延させて、レイアウトが確定してから計算
        setTimeout(() => {
          if (!imageRef.current || !containerRef.current) return
          
          const container = containerRef.current
          const img = imageRef.current
          
          // getBoundingClientRect()を使って正確な位置とサイズを取得
          const containerRect = container.getBoundingClientRect()
          const imgRect = img.getBoundingClientRect()
          
          // 画像の表示サイズ（LayoutEditor と同じく getBoundingClientRect を使用）
          const imgDisplayWidth = imgRect.width
          const imgDisplayHeight = imgRect.height
          
          // コンテナ内での画像の相対位置（オフセット）
          const offsetX = imgRect.left - containerRect.left
          const offsetY = imgRect.top - containerRect.top
          
          const scaleX = imgDisplayWidth / layout.canvas_width
          const scaleY = imgDisplayHeight / layout.canvas_height
          const scaleForSize = Math.min(scaleX, scaleY)
          setImageScale({ scaleX, scaleY, scaleForSize, offsetX, offsetY })
        }, 100)
      }
    }

    updateImageScale()
    
    // リサイズ時に再計算
    const handleResize = () => {
      updateImageScale()
    }
    window.addEventListener('resize', handleResize)
    
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [layout.image_url, layout.canvas_width, layout.canvas_height])

  useEffect(() => {
    // Realtime購読
    const seatIds = initialSeats.map(s => s.id)
    
    const channel = supabase
      .channel(`admin_seat_status:${store.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'seat_status',
        },
        (payload) => {
          // 該当店舗の席のみ更新
          if (payload.new && seatIds.includes(payload.new.seat_id)) {
            setSeats((prevSeats) =>
              prevSeats.map((seat) =>
                seat.id === payload.new.seat_id
                  ? { ...seat, status: payload.new.status as SeatStatusType }
                  : seat
              )
            )
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [store.id, initialSeats, supabase])

  const handleSeatClick = (seat: SeatWithStatus) => {
    setSelectedSeat(seat)
  }

  const handleStatusChange = async (newStatus: SeatStatusType) => {
    if (!selectedSeat || isUpdating) return

    setIsUpdating(true)
    try {
      const { error } = await supabase
        .from('seat_status')
        .update({
          status: newStatus,
        })
        .eq('seat_id', selectedSeat.id)

      if (error) throw error

      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat.id === selectedSeat.id ? { ...seat, status: newStatus } : seat
        )
      )
      setSelectedSeat(null)
    } catch (error) {
      console.error('Error updating seat status:', error)
      alert('席状態の更新に失敗しました')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleResetAll = async () => {
    if (!confirm('すべての席を「空き」に戻しますか？')) return

    setIsUpdating(true)
    try {
      const { error } = await supabase
        .from('seat_status')
        .update({ status: 'available' })
        .in(
          'seat_id',
          seats.map((s) => s.id)
        )

      if (error) throw error

      setSeats((prevSeats) =>
        prevSeats.map((seat) => ({ ...seat, status: 'available' }))
      )
      alert('すべての席を「空き」に戻しました')
    } catch (error) {
      console.error('Error resetting seats:', error)
      alert('席状態のリセットに失敗しました')
    } finally {
      setIsUpdating(false)
    }
  }

  // 元画像（canvas）のアスペクト比を保つ
  const canvasStyle = {
    width: '100%',
    maxWidth: '100%',
    maxHeight: '80vh',
    aspectRatio: layout.canvas_width / layout.canvas_height,
  } as React.CSSProperties

  return (
    <div className="min-h-screen bg-gray-50 p-2 sm:p-4">
      <div className="max-w-7xl mx-auto">
        {/* ヘッダー */}
        <div className="mb-4 sm:mb-6 flex items-center justify-between gap-3">
          <div>
            <button
              onClick={() => router.push('/admin')}
              className="text-blue-600 hover:text-blue-800 mb-2 text-sm sm:text-base"
            >
              ← 店舗一覧に戻る
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{store.name} - 管理画面</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleResetAll}
              disabled={isUpdating}
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 disabled:opacity-50 text-sm sm:text-base"
            >
              全席を空きに戻す
            </button>
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="p-2 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-gray-700"
                aria-label="メニュー"
                aria-expanded={menuOpen}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-1 w-48 py-1 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      router.push(`/admin/stores/${store.slug}/layout`)
                    }}
                    className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    レイアウト設定
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false)
                      router.push(`/admin/stores/${store.slug}/seats`)
                    }}
                    className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    座席設定
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* レイアウトキャンバス */}
        <div className="bg-white rounded-lg shadow-lg p-4 overflow-auto mb-6">
          <div ref={containerRef} className="relative mx-auto" style={canvasStyle}>
            {/* 背景画像 */}
            {layout.image_url && (
              <img
                ref={imageRef}
                src={layout.image_url}
                alt={`${store.name}のレイアウト`}
                className="absolute inset-0 w-full h-full object-contain"
                style={{ zIndex: 0 }}
                onLoad={() => {
                  // 画像読み込み後にスケールとオフセットを再計算
                  setTimeout(() => {
                    if (!imageRef.current || !containerRef.current) return
                    
                    const container = containerRef.current
                    const img = imageRef.current
                    
                    // getBoundingClientRect()を使って正確な位置とサイズを取得
                    const containerRect = container.getBoundingClientRect()
                    const imgRect = img.getBoundingClientRect()
                    
                    // 画像の表示サイズ
                    const imgDisplayWidth = imgRect.width
                    const imgDisplayHeight = imgRect.height
                    
                    // コンテナ内での画像の相対位置（オフセット）
                    const offsetX = imgRect.left - containerRect.left
                    const offsetY = imgRect.top - containerRect.top
                    
                    const scaleX = imgDisplayWidth / layout.canvas_width
                    const scaleY = imgDisplayHeight / layout.canvas_height
                    const scaleForSize = Math.min(scaleX, scaleY)
                    setImageScale({ scaleX, scaleY, scaleForSize, offsetX, offsetY })
                  }, 100)
                }}
              />
            )}

            {/* 座席オーバーレイ（位置は scaleX/scaleY、サイズは scaleForSize で正方形表示） */}
            <div className="relative" style={{ zIndex: 1 }}>
              {seats.map((seat) => (
                <button
                  key={seat.id}
                  onClick={() => handleSeatClick(seat)}
                  className="absolute transition-all hover:scale-110"
                  style={{
                    left: `${imageScale.offsetX + seat.position_x * imageScale.scaleX}px`,
                    top: `${imageScale.offsetY + seat.position_y * imageScale.scaleY}px`,
                    width: `${seat.width * imageScale.scaleForSize}px`,
                    height: `${seat.height * imageScale.scaleForSize}px`,
                  }}
                  title={`${seat.name} (${seat.code}) - ${STATUS_LABELS[seat.status]}`}
                >
                  <div
                    className={`w-full h-full border-2 ${
                      selectedSeat?.id === seat.id
                        ? 'border-blue-600 border-4'
                        : 'border-white'
                    } shadow-md flex items-center justify-center ${
                      STATUS_COLORS[seat.status]
                    } ${isCounterSeat(seat) ? 'rounded-full' : 'rounded-lg'}`}
                  >
                    <span className="text-white text-xs font-bold drop-shadow">
                      {seat.code}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 状態変更モーダル */}
        {selectedSeat && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-4 sm:p-6 max-w-md w-full">
              <h2 className="text-lg sm:text-xl font-bold mb-3 sm:mb-4">
                {selectedSeat.name} ({selectedSeat.code})
              </h2>
              <p className="text-sm sm:text-base text-gray-600 mb-3 sm:mb-4">現在の状態: {STATUS_LABELS[selectedSeat.status]}</p>
              <p className="text-xs sm:text-sm text-gray-500 mb-4 sm:mb-6">新しい状態を選択してください</p>

              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    onClick={() => handleStatusChange(status)}
                    disabled={isUpdating || selectedSeat.status === status}
                    className={`p-2 sm:p-3 rounded-lg border-2 transition-all ${
                      selectedSeat.status === status
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    <div className={`w-full h-6 sm:h-8 rounded mb-1 sm:mb-2 ${STATUS_COLORS[status]}`} />
                    <span className="text-xs sm:text-sm font-medium">{STATUS_LABELS[status]}</span>
                  </button>
                ))}
              </div>

              <button
                onClick={() => setSelectedSeat(null)}
                className="mt-4 sm:mt-6 w-full px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 text-sm sm:text-base"
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {/* 座席一覧テーブル */}
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900">座席一覧</h2>
          </div>
          {/* モバイル: カード形式 */}
          <div className="block sm:hidden divide-y divide-gray-200">
            {seats.map((seat) => (
              <div
                key={seat.id}
                className="p-4 hover:bg-gray-50"
                onClick={() => handleSeatClick(seat)}
              >
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="font-medium text-gray-900 text-sm">
                      {seat.name} ({seat.code})
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      定員: {seat.capacity}名
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSeatClick(seat)
                    }}
                    className="text-blue-600 hover:text-blue-800 text-xs px-2 py-1 bg-blue-50 rounded"
                  >
                    変更
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded ${STATUS_COLORS[seat.status]}`} />
                  <span className="text-xs text-gray-600">{STATUS_LABELS[seat.status]}</span>
                </div>
              </div>
            ))}
          </div>
          {/* デスクトップ: テーブル形式 */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    コード
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    名前
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    状態
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    定員
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {seats.map((seat) => (
                  <tr key={seat.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {seat.code}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {seat.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-3 h-3 rounded ${STATUS_COLORS[seat.status]}`}
                        />
                        <span className="text-sm text-gray-600">
                          {STATUS_LABELS[seat.status]}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {seat.capacity}名
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <button
                        onClick={() => handleSeatClick(seat)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        変更
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
