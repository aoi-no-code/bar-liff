-- seat_status 更新時に seat_status_logs へ挿入するトリガーが
-- RLS により 42501 で失敗する問題を修正する。
-- トリガー関数を SECURITY DEFINER にし、定義者権限で INSERT するようにする。

CREATE OR REPLACE FUNCTION log_seat_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO seat_status_logs (
    store_id,
    seat_id,
    before_status,
    after_status,
    changed_by,
    changed_at
  )
  VALUES (
    (SELECT store_id FROM seats WHERE id = NEW.seat_id),
    NEW.seat_id,
    OLD.status,
    NEW.status,
    NEW.updated_by,
    NOW()
  );
  RETURN NEW;
END;
$$;
