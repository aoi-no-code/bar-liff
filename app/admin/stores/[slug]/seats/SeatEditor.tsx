'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Store, Layout, SeatWithStatus, SeatStatusType } from '@/types/database'

interface SeatEditorProps {
  store: Store
  layout: Layout
  initialSeats: SeatWithStatus[]
}

interface SeatFormData {
  code: string
  name: string
  capacity: number
  position_x: number
  position_y: number
  width: number
  height: number
}

export default function SeatEditor({ store, layout, initialSeats }: SeatEditorProps) {
  const [seats, setSeats] = useState<SeatWithStatus[]>(initialSeats)
  const [selectedSeat, setSelectedSeat] = useState<SeatWithStatus | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [imageScale, setImageScale] = useState({ scaleX: 1, scaleY: 1 })
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [formData, setFormData] = useState<SeatFormData>({
    code: '',
    name: '',
    capacity: 4,
    position_x: 100,
    position_y: 100,
    width: 80,
    height: 80,
  })
  const [isSaving, setIsSaving] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleAddClick = () => {
    setFormData({
      code: '',
      name: '',
      capacity: 4,
      position_x: 100,
      position_y: 100,
      width: 80,
      height: 80,
    })
    setIsAdding(true)
    setIsEditing(false)
    setSelectedSeat(null)
  }

  const handleEditClick = (seat: SeatWithStatus) => {
    setFormData({
      code: seat.code,
      name: seat.name,
      capacity: seat.capacity,
      position_x: seat.position_x,
      position_y: seat.position_y,
      width: seat.width,
      height: seat.height,
    })
    setIsEditing(true)
    setIsAdding(false)
    setSelectedSeat(seat)
  }

  const handleCancel = () => {
    setIsAdding(false)
    setIsEditing(false)
    setSelectedSeat(null)
  }

  const handleSave = async () => {
    if (!formData.code || !formData.name) {
      alert('コードと名前を入力してください')
      return
    }

    setIsSaving(true)
    try {
      if (isAdding) {
        // 座席を追加
        const { data: newSeat, error: insertError } = await supabase
          .from('seats')
          .insert({
            store_id: store.id,
            code: formData.code,
            name: formData.name,
            capacity: formData.capacity,
            position_x: formData.position_x,
            position_y: formData.position_y,
            width: formData.width,
            height: formData.height,
            is_active: true,
          })
          .select()
          .single()

        if (insertError) throw insertError

        // seat_statusも自動的に作成される（トリガーで）
        setSeats([...seats, { ...newSeat, status: 'available' }])
        setIsAdding(false)
        alert('座席を追加しました')
      } else if (isEditing && selectedSeat) {
        // 座席を更新
        const { error: updateError } = await supabase
          .from('seats')
          .update({
            code: formData.code,
            name: formData.name,
            capacity: formData.capacity,
            position_x: formData.position_x,
            position_y: formData.position_y,
            width: formData.width,
            height: formData.height,
          })
          .eq('id', selectedSeat.id)

        if (updateError) throw updateError

        setSeats(
          seats.map((seat) =>
            seat.id === selectedSeat.id
              ? {
                  ...seat,
                  code: formData.code,
                  name: formData.name,
                  capacity: formData.capacity,
                  position_x: formData.position_x,
                  position_y: formData.position_y,
                  width: formData.width,
                  height: formData.height,
                }
              : seat
          )
        )
        setIsEditing(false)
        setSelectedSeat(null)
        alert('座席を更新しました')
      }
    } catch (error: any) {
      console.error('Error saving seat:', error)
      alert(`エラー: ${error.message}`)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (seat: SeatWithStatus) => {
    if (!confirm(`「${seat.name} (${seat.code})」を削除しますか？`)) return

    try {
      const { error } = await supabase.from('seats').update({ is_active: false }).eq('id', seat.id)

      if (error) throw error

      setSeats(seats.filter((s) => s.id !== seat.id))
      alert('座席を削除しました')
    } catch (error: any) {
      console.error('Error deleting seat:', error)
      alert(`エラー: ${error.message}`)
    }
  }

  const handleSeatClick = (seat: SeatWithStatus) => {
    if (isAdding || isEditing) return
    handleEditClick(seat)
  }

  // 画像のスケールを計算
  useEffect(() => {
    const updateImageScale = () => {
      if (imageRef.current && containerRef.current && layout.image_url) {
        const container = containerRef.current
        const img = imageRef.current
        
        // コンテナの実際のサイズ
        const containerWidth = container.offsetWidth
        const containerHeight = container.offsetHeight
        
        // 画像の実際の表示サイズ（object-containでスケールされた後）
        const imgDisplayWidth = img.offsetWidth
        const imgDisplayHeight = img.offsetHeight
        
        // スケール比率を計算
        const scaleX = imgDisplayWidth / layout.canvas_width
        const scaleY = imgDisplayHeight / layout.canvas_height
        
        setImageScale({ scaleX, scaleY })
      }
    }

    updateImageScale()
    
    // リサイズ時に再計算
    window.addEventListener('resize', updateImageScale)
    
    return () => {
      window.removeEventListener('resize', updateImageScale)
    }
  }, [layout.image_url, layout.canvas_width, layout.canvas_height])

  const canvasStyle = {
    width: `${layout.canvas_width}px`,
    height: `${layout.canvas_height}px`,
    maxWidth: '100%',
    maxHeight: '70vh',
  }

  return (
    <div className="min-h-screen bg-gray-50 p-2 sm:p-4">
      <div className="max-w-7xl mx-auto">
        {/* ヘッダー */}
        <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <button
              onClick={() => router.push(`/admin/stores/${store.slug}`)}
              className="text-blue-600 hover:text-blue-800 mb-2 text-sm sm:text-base"
            >
              ← 管理画面に戻る
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
              {store.name} - 座席設定
            </h1>
          </div>
          {!isAdding && !isEditing && (
            <button
              onClick={handleAddClick}
              className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm sm:text-base"
            >
              座席を追加
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* 左側: レイアウトキャンバス */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-lg p-4 overflow-auto">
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
                      // 画像読み込み後にスケールを再計算
                      if (imageRef.current && containerRef.current) {
                        const container = containerRef.current
                        const img = imageRef.current
                        const containerWidth = container.offsetWidth
                        const containerHeight = container.offsetHeight
                        const imgDisplayWidth = img.offsetWidth
                        const imgDisplayHeight = img.offsetHeight
                        const scaleX = imgDisplayWidth / layout.canvas_width
                        const scaleY = imgDisplayHeight / layout.canvas_height
                        setImageScale({ scaleX, scaleY })
                      }
                    }}
                  />
                )}

                {/* 座席オーバーレイ */}
                <div className="relative" style={{ zIndex: 1 }}>
                  {seats.map((seat) => (
                    <button
                      key={seat.id}
                      onClick={() => handleSeatClick(seat)}
                      className="absolute transition-all hover:scale-110"
                      style={{
                        left: `${seat.position_x * imageScale.scaleX}px`,
                        top: `${seat.position_y * imageScale.scaleY}px`,
                        width: `${seat.width * imageScale.scaleX}px`,
                        height: `${seat.height * imageScale.scaleY}px`,
                      }}
                      title={`${seat.name} (${seat.code})`}
                    >
                      <div
                        className={`w-full h-full rounded-lg border-2 ${
                          selectedSeat?.id === seat.id
                            ? 'border-blue-600 border-4'
                            : 'border-white'
                        } shadow-md flex items-center justify-center bg-blue-500 opacity-80 hover:opacity-100`}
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
          </div>

          {/* 右側: フォーム */}
          <div className="lg:col-span-1">
            {(isAdding || isEditing) && (
              <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6">
                <h2 className="text-lg sm:text-xl font-bold mb-3 sm:mb-4">
                  {isAdding ? '座席を追加' : '座席を編集'}
                </h2>

                <div className="space-y-3 sm:space-y-4">
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                      座席コード <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                      placeholder="例: T1, C1"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                      座席名 <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                      placeholder="例: テーブル1"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                      定員
                    </label>
                    <input
                      type="number"
                      value={formData.capacity}
                      onChange={(e) =>
                        setFormData({ ...formData, capacity: parseInt(e.target.value) || 4 })
                      }
                      className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                      min="1"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        X座標
                      </label>
                      <input
                        type="number"
                        value={formData.position_x}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            position_x: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                        min="0"
                      />
                    </div>
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        Y座標
                      </label>
                      <input
                        type="number"
                        value={formData.position_y}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            position_y: parseInt(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                        min="0"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">幅</label>
                      <input
                        type="number"
                        value={formData.width}
                        onChange={(e) =>
                          setFormData({ ...formData, width: parseInt(e.target.value) || 80 })
                        }
                        className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                        min="20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">高さ</label>
                      <input
                        type="number"
                        value={formData.height}
                        onChange={(e) =>
                          setFormData({ ...formData, height: parseInt(e.target.value) || 80 })
                        }
                        className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                        min="20"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-4">
                    <button
                      onClick={handleSave}
                      disabled={isSaving}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 text-sm sm:text-base"
                    >
                      {isSaving ? '保存中...' : '保存'}
                    </button>
                    <button
                      onClick={handleCancel}
                      className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 text-sm sm:text-base"
                    >
                      キャンセル
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 座席一覧 */}
            {!isAdding && !isEditing && (
              <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200">
                  <h2 className="text-base sm:text-lg font-semibold text-gray-900">座席一覧</h2>
                </div>
                <div className="divide-y divide-gray-200 max-h-[60vh] overflow-y-auto">
                  {seats.length === 0 ? (
                    <div className="p-4 sm:p-6 text-center text-gray-500 text-sm">
                      座席が登録されていません
                    </div>
                  ) : (
                    seats.map((seat) => (
                      <div
                        key={seat.id}
                        className="p-3 sm:p-4 hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleEditClick(seat)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-gray-900 text-sm sm:text-base truncate">
                              {seat.name} ({seat.code})
                            </div>
                            <div className="text-xs sm:text-sm text-gray-500">
                              定員: {seat.capacity}名 · ({seat.position_x}, {seat.position_y})
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDelete(seat)
                            }}
                            className="text-red-600 hover:text-red-800 text-xs sm:text-sm flex-shrink-0"
                          >
                            削除
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
