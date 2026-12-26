# みんなでガチャメーカー v13 → v14 差分（2.0.0 検証用）

本番・Supabase SQL・Edge Functions・署名設定には変更なし。既存の kick-participant を利用します。
ZIPを解凍し、中身を C:\dev\gachamaker-app に上書きしてください。
web/network-config.js は差分に含めません。現在のステージング設定を保持してください。

## 変更点
- ルーム終了、強制退出、参加資格喪失確定時に同期停止・Realtime切断。再同期ボタンを非表示、抽選操作を無効化。戻る操作で退出確認を再度出さずに戻る。
- ホストの参加者一覧に「強制退出」を追加。ホスト本人と一般参加者には表示しない。投入受付中のみ操作可能。確認ダイアログを経て実行。対象者の投入済み候補は保持。
- 一時的通信障害時には再同期ボタンを残す。新しいルームでは再同期を再表示。

## ローカル確認
コマンドプロンプトで:
cd /d C:\dev\gachamaker-app
npm test
npm run test:qa
py -m http.server 8080 --bind 127.0.0.1 --directory web

ChromeとEdgeで http://127.0.0.1:8080/ を別々に開き、Ctrl+F5 で更新。
既存のステージング設定が有効であることを確認（必要時のみ環境変数を入れ直して npm run build）。
再同期非表示、ホストのみ強制退出、キャンセル、強制退出後の両画面、ルーム終了後の両画面、新規ルームへの参加を確認。
公開版1.1や本番プロジェクトには変更しないでください。
web/network-config.js と supabase/.temp/ をコミットしないでください。

自動検証：npm test・npm run test:qa PASS（任意のCanvas描画テストは従来通りスキップ）。
オンラインの新規テストは模擬APIベース。実ステージングでのChrome/Edge確認とiPhone TestFlightは未実施。
