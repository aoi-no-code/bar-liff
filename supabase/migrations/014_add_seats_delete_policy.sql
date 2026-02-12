-- seatsテーブル: 認証ユーザーが行を物理削除できるようにする
-- seat_status / seat_status_logs は seats(id) に ON DELETE CASCADE 済みのため、座席削除時に自動削除される

CREATE POLICY "Authenticated users can delete seats"
  ON seats FOR DELETE
  USING (auth.role() = 'authenticated');
