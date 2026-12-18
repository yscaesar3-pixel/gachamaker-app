# ステージング環境構築（次工程・まだ実行しない）
本番データ・本番プロジェクトには一切変更を加えません。Supabaseの別プロジェクトで新クライアントだけに使用する検証環境です。実名・個人情報を使用しないこと。
1. Supabaseの新規プロジェクトを作成し、プロジェクトURLとlegacy anon JWTを取得。service_roleやsecret keyを端末・ソースコードに入れない。
2. 新規プロジェクトのSQL Editorで、以下の同梱SQLを順番に一度ずつ実行する（必ず新規プロジェクトを選択）。
   - supabase/schema.sql
   - supabase/functions.sql
   - supabase/grants.sql
   - supabase/atomic-candidates-v2.sql
   - supabase/synchronized-shake.sql
   - supabase/cron.sql
   SQLが失敗したら後続を実行せず、エラーを共有してください。gachaスキーマはData APIのexposed schemasに含め、anon/authenticatedにテーブルやRPCの直接権限を追加しないこと。gachaテーブルのRLSは有効のまま。pg_cronとRealtimeの動作を確認。
3. 同梱supabase/functionsディレクトリを新規プロジェクトへデプロイ（Supabase CLI等）。全関数と共通_sharedが必要。元の認証設定を引き継ぎ、JWTの検証を無効化して問題を回避しないこと。特に create-room, join-room, resume-session, add-candidate, add-candidates-v2, shake-room, start-draw, mark-ready, open-capsule, restart-draw, finish-room, leave-room, delete-candidate。
4. Codemagicの検証用環境変数として GACHA_STAGE_URL、GACHA_STAGE_ANON_KEY を登録。既存 ios_signing の設定を変更・削除しない。利用する環境変数グループをワークフローに追加した上で新しいビルドを実行。npm run build がstaging online enabledを表示すること。
5. TestFlightの同じ検証ビルドを複数iPhoneに入れ、作成・参加、候補公開/秘密、個別/一括投入、ホスト・参加者シェイク、抽選開始/排出色/一斉開封、個別開封、結果一致、再抽選、バックグラウンド復帰、通信断、退出、終了、負荷をテストする。
6. 非公開の候補や当選結果が開封前の認証済み応答に含まれないこと、Realtime通知に候補文字列や名前が含まれないこと、別ルームのトークン・退出済みトークン・権限外の操作を拒否することを検証する。
7. 公開中プロジェクトとの互換性・セキュリティ・負荷・プライバシー・広告のチェック後に本番移行を別途計画する。

注意：このSQLとEdge Functionはステージング実環境へ未デプロイ、未実行。元の本番アプリとの混在は未検証。元版ではRealtimeの結果通知に文字が含まれていたが、今回は同期の合図のみとするため、旧クライアントとの互換性は保証しない。
