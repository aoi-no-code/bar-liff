# 座席レイアウト 仕様書

座席レイアウトの座標系と表示の流れを、順序を追って整理したドキュメントです。

## 3画面で同じ表示にするための統一ルール

- **キャンバス**: DB の `layout.canvas_width` / `layout.canvas_height`（保存時＝画像の natural サイズ）。
- **画像の表示サイズ**: いずれも `getBoundingClientRect()` で取得した `imgRect.width` / `imgRect.height`。
- **スケール**: `scaleX = imgDisplayWidth / canvas_width`, `scaleY = imgDisplayHeight / canvas_height`。
- **座席の表示位置**: `left = offsetX + position_x * scaleX`, `top = offsetY + position_y * scaleY`。
- **座席の表示サイズ**: `width = seat.width * scaleX`, `height = seat.height * scaleY`。
- **オフセット**: コンテナ内での画像の左上 = `offsetX = imgRect.left - containerRect.left`, `offsetY = imgRect.top - containerRect.top`。

編集画面・お客様画面・管理画面の3つで上記を揃えることで、ずれずに同じ見た目になる。

---

## 1. データの定義

### 1.1 座標系の基準（Canvas座標系）

- **canvas_width**, **canvas_height**: レイアウトの「仮想キャンバス」の幅と高さ（数値、ピクセル単位の論理サイズ）。
- すべての座席の位置・サイズは **このキャンバス座標系** で保存・計算される。
- 座席の **position_x, position_y** はキャンバス上の左上の座標（0 ～ canvas_width / 0 ～ canvas_height）。
- 座席の **width, height** もキャンバス座標系の長さ。

### 1.2 保存されているデータ

| 保存先 | 項目 | 意味 |
|--------|------|------|
| DB `layouts` | canvas_width, canvas_height | キャンバスの論理サイズ |
| DB `layouts` | image_url | フロアプラン画像URL |
| DB `seats` | position_x, position_y | 座席の左上のキャンバス座標 |
| DB `seats` | width, height | 座席のキャンバス上の幅・高さ |

---

## 2. レイアウト設定画面（LayoutEditor）の流れ

### 2.1 初期状態・画像選択

1. 管理画面で「レイアウト設定」を開く。
2. 左パネルからフロアプラン画像を選択する（Storageの画像一覧）。
3. 中央に画像が表示される（`maxWidth: 100%`, `maxHeight: 80vh`, `width: auto`, `height: auto` のため、**アスペクト比を保ったまま** リサイズされる）。

### 2.2 キャンバスサイズの決定（ここに不整合の原因があり得る）

1. 画像の **naturalWidth / naturalHeight** が `handleImageLoad` で取得され、`imageSize` に保存される。
2. ユーザーが「設定を保存」を押すと **handleSave** で次のように保存される:
   - **canvas_width** = `imageSize.width`（= 画像の naturalWidth）
   - **canvas_height** = `imageSize.height`（= 画像の naturalHeight）
3. **重要**: 保存するまで `layout` が null の場合や、既存レイアウトの canvas が **別の画像・別サイズ** のままの場合、編集時と保存後の座標系が一致しない可能性がある。

### 2.3 座席の追加（クリックで配置）

1. 「座席を追加」→ 画像上をクリック。
2. **handleImageClick** の流れ:
   - コンテナと画像の `getBoundingClientRect()` で表示上の位置・サイズを取得。
   - クリック位置を「画像の左上を原点とした表示ピクセル」に変換: `imgClickX`, `imgClickY`。
   - スケールを計算:
     - `scaleX = imgRect.width / layout.canvas_width`
     - `scaleY = imgRect.height / layout.canvas_height`
   - キャンバス座標に変換:
     - `actualX = imgClickX / scaleX`
     - `actualY = imgClickY / scaleY`
   - この `(actualX, actualY)` を **handleAddSeat** に渡し、DB には **position_x, position_y** として保存（キャンバス座標）。

### 2.4 座席のドラッグ

1. 座席をドラッグすると **handleMouseMove**（draggingSeat 時）が動く。
2. マウス位置から同様に `scaleX, scaleY` と `actualX, actualY`（キャンバス座標）を計算。
3. 座席の新しい **position_x, position_y** をキャンバス座標で更新し、DB にも保存。

### 2.5 座席のリサイズ（通常）

1. 角ハンドルをドラッグ（Shift なし）。
2. **actualX, actualY** から座席の各辺の位置を決め、**width, height** をキャンバス座標で更新。

### 2.6 座席のリサイズ（Shift 押下＝表示上で正方形）

1. 固定コーナー（対角）をキャンバス座標で決定。
2. マウス位置と固定コーナーを **表示座標（ピクセル）** に変換。
3. 表示座標上での距離の最大値を **S（表示ピクセルでの一辺の長さ）** とする（最小 20px）。
4. **表示ピクセルで正方形**になるよう逆算:
   - 表示で S×S になるには `width * scaleX = S`, `height * scaleY = S`。
   - よって **newWidth = S / scaleX**, **newHeight = S / scaleY**（キャンバス上では異なる値でもよい）。
5. この newWidth, newHeight と固定コーナーから newX, newY を求め、キャンバス座標で保存。

### 2.7 編集画面での座席の描画（オーバーレイ）

1. 画像と同じ位置・同じサイズの div を `absolute` で重ねる。
   - 位置: `(imgOffsetX, imgOffsetY)`（コンテナから見た画像の左上）
   - サイズ: `(imgDisplayWidth, imgDisplayHeight)`（画像の表示サイズ）
2. スケール:
   - `scaleX = imgDisplayWidth / layout.canvas_width`
   - `scaleY = imgDisplayHeight / layout.canvas_height`
3. 各座席をキャンバス座標から表示座標へ変換して描画:
   - 左: `seat.position_x * scaleX`
   - 上: `seat.position_y * scaleY`
   - 幅: `seat.width * scaleX`
   - 高さ: `seat.height * scaleY`

**ここでずれの原因**: 画像が横長だと **scaleX ≠ scaleY** になる。キャンバス上で「正方形」(width=height) の座席も、表示上は `(width*scaleX) × (height*scaleY)` となり、**縦長 or 横長の四角** になってしまう。

---

## 3. お客様向け画面（StoreLayoutClient）の流れ

### 3.1 コンテナと画像

1. コンテナのスタイル:
   - `width: layout.canvas_width px`
   - `height: layout.canvas_height px`
   - `maxWidth: '100%'`, `maxHeight: '100vh'`
   → コンテナの **論理サイズ** はキャンバスと同じ。ビューポートで縮小される。
2. 画像は `absolute inset-0 w-full h-full object-contain`。
   - コンテナいっぱいに置かれ、**アスペクト比を保って** 収まる。
   - キャンバスが画像の natural サイズと同じなら、コンテナと画像のアスペクト比は一致し、画像はコンテナにぴったりはまる。

### 3.2 スケール・オフセットの計算

1. `getBoundingClientRect()` でコンテナと画像の実際の表示サイズ・位置を取得。
2. `imgDisplayWidth = imgRect.width`, `imgDisplayHeight = imgRect.height`。
3. オフセット（コンテナ内で画像が左上からどれだけずれているか）:
   - `offsetX = imgRect.left - containerRect.left`
   - `offsetY = imgRect.top - containerRect.top`
4. スケール:
   - `scaleX = imgDisplayWidth / layout.canvas_width`
   - `scaleY = imgDisplayHeight / layout.canvas_height`

### 3.3 座席の描画

各座席について:

- 左: `offsetX + seat.position_x * scaleX`
- 上: `offsetY + seat.position_y * scaleY`
- 幅: `seat.width * scaleX`
- 高さ: `seat.height * scaleY`

編集画面と同じ式（オフセット分だけ加算）なので、**layout.canvas_width/height と scale の算出が一致していれば**、編集画面とお客様画面で同じ位置・同じ形になる。

---

## 4. ずれが起きうるポイント（整理）

| # | 項目 | 内容 |
|---|------|------|
| 1 | キャンバスと画像の不一致 | 保存時に **canvas_width/height = 画像の naturalWidth/Height** にしていない、または昔のレイアウトのまま別画像を使っていると、座標系が画像と合わない。 |
| 2 | 編集画面で layout が null | 新規で画像だけ選んで「保存」していないと `layout` が null。その状態では座席追加・オーバーレイの計算が動かない／エラーになる。 |
| 3 | 画像が横長のときの 1:1 | 編集画面では **scaleX ≠ scaleY** のため、キャンバス上で width=height の「正方形」を保存しても、表示は `width*scaleX` と `height*scaleY` で別倍率になり、**縦長 or 横長** に見える。Shift リサイズの「1:1」はキャンバス上の 1:1 を目指しているが、表示上はスケール差で歪む。 |
| 4 | お客様画面のコンテナ | コンテナが `canvas_width × canvas_height` の CSS ピクセルで、画像が `object-contain` のため、キャンバスと画像のアスペクト比が一致していれば scaleX=scaleY に近くなる。一致していないと、やはり scaleX≠scaleY になり、正方形が歪む。 |

---

## 5. 仕様として一貫させるための前提（推奨）

1. **キャンバス = 画像の実サイズ**
   - 保存時は必ず `canvas_width = imageRef.current.naturalWidth`, `canvas_height = imageRef.current.naturalHeight` とする（現在の handleSave の仕様を維持）。
2. **座標系は常にキャンバス**
   - すべての座標・サイズはキャンバス座標系で統一（position_x, position_y, width, height）。
3. **表示は「キャンバス → 表示ピクセル」のみ**
   - 表示幅/高さを `layout.canvas_width/height` で割って scaleX, scaleY を出し、それで座標・サイズを掛ける。
4. **1:1 の意味（採用仕様）**
   - **表示ピクセルで正方形**にする。Shift リサイズ時は「表示上の一辺の長さ S（ピクセル）」を決め、逆算してキャンバス座標を設定する。
   - 表示で S×S になるには `width * scaleX = S`, `height * scaleY = S` なので、`width = S/scaleX`, `height = S/scaleY` を保存する。画像が横長のときはキャンバス上で width ≠ height になるが、画面上では正方形になる。

---

## 6. 現在の処理の流れ（短い要約）

1. 画像を選択 → 表示（アスペクト比維持）。
2. 「設定を保存」で canvas_width/height = 画像の natural 幅・高さを保存。
3. クリックで座席追加: 表示座標 → scale で割る → キャンバス座標で保存。
4. ドラッグ・リサイズ: マウスをキャンバス座標に変換し、キャンバス座標で更新・保存。
5. Shift リサイズ: 表示上の距離から調和平均で「キャンバス上の 1 辺」を算出し、width=height で保存。
6. 編集画面のオーバーレイ: キャンバス座標 × scaleX/scaleY で表示。
7. お客様画面: 同じ scale 計算 + オフセットで、キャンバス座標を表示ピクセルに変換して描画。

このドキュメントを前提に、ずれの原因を「キャンバスと画像の不一致」「scaleX≠scaleY による見た目の歪み」のどちらに近いか切り分けすると修正しやすくなります。
