# layout.canvas_width / canvas_height が変更される箇所

DB の `layouts` テーブルの `canvas_width` / `canvas_height` を**更新している**コードは次の 1 箇所のみです。

---

## 1. LayoutEditor.tsx の「レイアウトを保存」処理（唯一の更新元）

| ファイル | 行 | 処理 |
|----------|-----|------|
| `app/admin/stores/[slug]/layout/LayoutEditor.tsx` | 789–839 | `handleSave` |

### 流れ

1. **保存時に使っている値**（797–799 行目）:
   ```ts
   const canvasWidth = imageSize.width || 1000
   const canvasHeight = imageSize.height || 600
   ```
   → **state の `imageSize`** をそのまま DB に保存している。

2. **`imageSize` が更新されるタイミング**（124–131 行目）:
   - **`handleImageLoad`** が呼ばれたときだけ。
   - メインのレイアウト用 `<img>` の **`onLoad`**（1101 行目）にのみ紐づいている。

### ずれの原因になり得る点

- **画像を差し替えた直後に保存した場合**  
  別の画像を選択 → `selectedImageUrl` は変わるが、**新しい画像の `onLoad` がまだ発火していない**と、`imageSize` は**前の画像のサイズ**のまま。  
  その状態で「保存」すると、**現在表示している画像と違う canvas サイズ**が DB に書き込まれる。
- **初回表示で画像がキャッシュで一瞬で出る場合**  
  まれに `onLoad` のタイミングがずれ、`imageSize` が初期値の 1000×600 のままになる可能性がある。

---

## 2. 参照のみ（更新していない箇所）

次のファイルでは `layout.canvas_width` / `layout.canvas_height` を**読むだけ**で、DB には書き込んでいません。

| ファイル | 用途 |
|----------|------|
| `app/admin/stores/[slug]/layout/LayoutEditor.tsx` | キャンバス計算のフォールバック・オーバーレイのスケール |
| `app/admin/stores/[slug]/AdminStoreLayoutClient.tsx` | 表示スケール・aspect-ratio |
| `app/stores/[slug]/StoreLayoutClient.tsx` | 表示スケール・aspect-ratio |
| `app/admin/stores/[slug]/seats/SeatEditor.tsx` | 表示スケール・コンテナサイズ |
| `types/database.ts` | 型定義 |
| `supabase/migrations/001_initial_schema.sql` | カラム定義 |
| `supabase/migrations/002_seed_data.sql` | 初期データ投入（INSERT） |

---

## 3. 結論と推奨対応

- **canvas サイズを更新しているのは「LayoutEditor の handleSave」だけ**で、他に勝手に更新しているコードはありません。
- ずれの原因は、**保存時に state の `imageSize`（= 前の画像 or 未ロード時の値）を使ってしまっていること**です。
- **推奨**: 保存時は **`imageRef.current` の `naturalWidth` / `naturalHeight`** を参照するようにし、「今表示している画像」のサイズだけを DB に書き込むようにする。
