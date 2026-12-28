# V17：共有リンクからのアプリ起動（2.0.0 検証用）

## 内容
- 通常の候補数・文字量では HTTPS リンクを生成。リンクをタップすると対応版 iOS アプリで共有内容確認画面へ。
- LINEなどの内蔵ブラウザで直接起動しない場合、Web案内ページの「アプリで開く」または「共有リンクをコピー」を使用。
- 最大1,800文字を超えるURLは従来の GM1/GM2 形式に切り替え（長いURLの切断を避けるための実装上限。すべての送信アプリでのリンク化は保証しない）。
- 公開/秘密設定、従来のコード読み込み、プリセット・履歴・演出・Supabaseオンライン通信を維持。
- URLの候補データはフラグメントに格納。外部サーバーへ候補を登録しない。暗号化ではないため個人情報や本当の秘密は入れないこと。
- 共有リンクを受け取ってもプレイ中のルーム/候補を自動破棄しない。ホームに戻ると読み込み画面へ。初回説明が表示されていれば閉じた後に表示。
- 受信時は確認画面を表示し「ひとりで回す」で開始。抽選は勝手に開始しない。

## 公開前の設定（Windows）
1. app差分は C:\dev\gachamaker-app、pages差分は C:\dev\yscaesar3-pixel.github.io に展開する。Pagesの既存ファイル（特に apple-app-site-association、.well-known 内）と衝突する場合は上書きせず統合する。
2. Pages が main のルートを配信していること、カスタムドメインへの転送がないことを確認。Pages差分をコミット・プッシュ。Jekyllが .well-known を除外する場合は既存 _config.yml の include に .well-known を追加する（既存設定を保持）。既存サイトの構築方法を確認せず .nojekyll を追加しないこと。
3. 公開後、HTTPSで /gacha-share/ と /.well-known/apple-app-site-association が正常応答し、AASA がリダイレクトなしのJSONで配信されることを確認（ルートにも同一ファイルを配備）。AASA の App ID の接頭辞 ACYAZKU7GH は Apple Developer の GachaMaker Identifier で確認。
4. Apple Developer > Certificates, Identifiers & Profiles > Identifiers > GachaMaker (com.yutaXXX.gachamaker) > Associated Domains を有効化し保存。署名設定はこのアプリだけ。既存証明書を削除しない。
5. 変更された App ID の provisioning profile は再生成が必要。Codemagic の既存 fetch-signing-files --create を使ってビルド。署名エラー時は GachaMaker プロファイルだけを確認し、必要に応じ再生成（証明書や他のアプリは変更しない）。
6. PCで npm test と npm run test:qa を実行。app差分の変更ファイルだけを git add し、web/network-config.js と supabase/.temp/ はコミットしない。Codemagicの staging 環境設定を維持し TestFlight ビルド。
7. TestFlightの新ビルドを使い、PCからLINEにリンクを送ってiPhoneで開く。未起動/起動済み、公開/秘密、プレイ中、LINE内ブラウザ、Safari、旧コード、長いデータを検証。Apple側のAASA配信キャッシュやブラウザの設定により直接起動が遅れたり、Web案内に回る場合がある。App Store公開前はリンク先のApp Storeから取得できる旧版では利用不可。
8. まだ本番環境の接続設定は変更しない。

## 設定値
- Associated Domains: applinks:yscaesar3-pixel.github.io
- HTTPS: https://yscaesar3-pixel.github.io/gacha-share/#g=...
- フォールバック: gachamaker-yutaxxx://share/#g=...
- App Store ID: 6801938807（既存 Codemagic 定義から採用）
- Supabase・依存パッケージ・Codemagic の変更なし。

## 検証範囲
JS自動テストと公開案内ページのDOMモックで検証。Apple Developer設定、GitHub Pages公開、Apple署名、iOS実機、LINE実際の挙動は未検証。
