'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Store, Layout } from '@/types/database'

interface LayoutEditorProps {
  store: Store
  initialLayout: Layout | null
}

export default function LayoutEditor({ store, initialLayout }: LayoutEditorProps) {
  const [layout, setLayout] = useState<Layout | null>(initialLayout)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialLayout?.image_url || null
  )
  const [canvasWidth, setCanvasWidth] = useState(initialLayout?.canvas_width || 1000)
  const [canvasHeight, setCanvasHeight] = useState(initialLayout?.canvas_height || 600)
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // 画像ファイルのみ許可
      if (!file.type.startsWith('image/')) {
        alert('画像ファイルを選択してください')
        return
      }
      setImageFile(file)
      // プレビュー用URLを作成
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
    }
  }

  const handleUpload = async () => {
    if (!imageFile) {
      alert('画像を選択してください')
      return
    }

    setIsUploading(true)
    try {
      // ファイル名を生成（店舗slug + タイムスタンプ）
      const fileExt = imageFile.name.split('.').pop()
      const fileName = `${store.slug}-${Date.now()}.${fileExt}`
      const filePath = `${store.id}/${fileName}`

      // Supabase Storageにアップロード
      const { data, error: uploadError } = await supabase.storage
        .from('layouts')
        .upload(filePath, imageFile, {
          cacheControl: '3600',
          upsert: false,
        })

      if (uploadError) throw uploadError

      // 公開URLを取得
      const {
        data: { publicUrl },
      } = supabase.storage.from('layouts').getPublicUrl(filePath)

      setPreviewUrl(publicUrl)
      alert('画像のアップロードが完了しました。保存ボタンをクリックして設定を保存してください。')
    } catch (error: any) {
      console.error('Error uploading image:', error)
      alert(`アップロードエラー: ${error.message}`)
    } finally {
      setIsUploading(false)
    }
  }

  const handleSave = async () => {
    if (!previewUrl) {
      alert('画像をアップロードしてください')
      return
    }

    setIsSaving(true)
    try {
      if (layout) {
        // 既存のレイアウトを更新
        const { error } = await supabase
          .from('layouts')
          .update({
            image_url: previewUrl,
            canvas_width: canvasWidth,
            canvas_height: canvasHeight,
          })
          .eq('id', layout.id)

        if (error) throw error
        alert('レイアウト設定を保存しました')
      } else {
        // 新しいレイアウトを作成
        const { data: newLayout, error } = await supabase
          .from('layouts')
          .insert({
            store_id: store.id,
            type: 'image',
            image_url: previewUrl,
            canvas_width: canvasWidth,
            canvas_height: canvasHeight,
          })
          .select()
          .single()

        if (error) throw error
        setLayout(newLayout)
        alert('レイアウト設定を保存しました')
      }
    } catch (error: any) {
      console.error('Error saving layout:', error)
      const message = error?.message || error?.error_description || String(error)
      alert(`保存エラー: ${message}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-2 sm:p-4">
      <div className="max-w-4xl mx-auto">
        {/* ヘッダー */}
        <div className="mb-4 sm:mb-6">
          <button
            onClick={() => router.push(`/admin/stores/${store.slug}`)}
            className="text-blue-600 hover:text-blue-800 mb-2 text-sm sm:text-base"
          >
            ← 管理画面に戻る
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {store.name} - レイアウト設定
          </h1>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 space-y-4 sm:space-y-6">
          {/* 画像アップロード */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">レイアウト画像</h2>
            
            <div className="space-y-3 sm:space-y-4">
              {/* ファイル選択 */}
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-2">
                  画像ファイルを選択
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="block w-full text-xs sm:text-sm text-gray-500 file:mr-2 sm:file:mr-4 file:py-1.5 sm:file:py-2 file:px-2 sm:file:px-4 file:rounded-md file:border-0 file:text-xs sm:file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>

              {/* アップロードボタン */}
              {imageFile && (
                <div>
                  <button
                    onClick={handleUpload}
                    disabled={isUploading}
                    className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 text-sm sm:text-base"
                  >
                    {isUploading ? 'アップロード中...' : '画像をアップロード'}
                  </button>
                </div>
              )}

              {/* プレビュー */}
              {previewUrl && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    プレビュー
                  </label>
                  <div className="border border-gray-300 rounded-lg p-4 bg-gray-50">
                    <img
                      src={previewUrl}
                      alt="レイアウトプレビュー"
                      className="max-w-full h-auto rounded"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* キャンバスサイズ設定 */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">キャンバスサイズ</h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  幅（px）
                </label>
                <input
                  type="number"
                  value={canvasWidth}
                  onChange={(e) => setCanvasWidth(parseInt(e.target.value) || 1000)}
                  className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                  min="100"
                />
              </div>
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  高さ（px）
                </label>
                <input
                  type="number"
                  value={canvasHeight}
                  onChange={(e) => setCanvasHeight(parseInt(e.target.value) || 600)}
                  className="w-full px-2 sm:px-3 py-1.5 sm:py-2 border border-gray-300 rounded-md text-sm"
                  min="100"
                />
              </div>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 mt-2">
              座席の座標はこのサイズを基準に設定されます
            </p>
          </div>

          {/* 保存ボタン */}
          <div className="flex gap-2 pt-4">
            <button
              onClick={handleSave}
              disabled={isSaving || !previewUrl}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 text-sm sm:text-base"
            >
              {isSaving ? '保存中...' : '設定を保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
