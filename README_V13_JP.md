# V13 実機テスト反映差分（2.0.0）
V12 + security patch 適用済みの C:\dev\gachamaker-app に、フォルダ階層を維持して上書きする差分ZIPです。既存 .git、package.json、package-lock.json、Supabase設定、アプリの保存領域と通信設定は変更しません。
- 抽選後、当選を含めた今回の抽選開始時の候補全体をプリセットに保存（ひとりで遊ぶモード。重複・順序維持）。
- ガチャ画面内で抽選前後に履歴を展開可能（ローカル履歴、最大200件）。ゲーム状態を維持。削除はホーム側履歴画面。
- iOS AppDelegateで applicationSupportsShakeToEdit=false を設定。シェイクによるガチャ撹拌は従来通り。Undo表示の解消は実機で要確認。
- 既存承認済みガチャ筐体画像を利用した新アイコン、新スプラッシュ。起動画面は縦長中央域に収め、ライト/ダーク同じデザイン。
- 変更箇所の自動テストと既存QA、cap sync ios は成功。実iOSコンパイル、実機の表示・Undo対策は未確認。ブラウザ描画確認はローカルChromium実体がないため未実施。
- ネイティブ依存・広告SDK・オンラインの設定に変更なし。現在のTestFlightは広告なし・オンライン無効のまま。
手順：npm run build、npm test、GitHub Desktopでcommit/push、Codemagicビルド。
実機確認：シェイク、1個・複数・当選戻しOFFでプリセット保存＆呼出し、ガチャ画面内履歴の前後表示、アイコン・起動画面。既存保存データ保持。
