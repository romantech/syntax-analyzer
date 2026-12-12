# 英語構文アナライザーとエディター

[한국어](README.md) · [English](README.en.md) · [简体中文](README.zh-Hans.md) · [日本語](README.ja.md)

![Syntax Analyzer](https://github.com/romantech/syntax-analyzer/assets/8604840/747803a5-7670-4c18-99b8-07c4245b5312)

Syntax Analyzer は、英文の構造を自動で分析し、結果を編集できるウェブアプリです。

- [アプリを開く](https://syntax-analyzer.romantech.net/)
- [API リファレンス](apps/api/README.md)
- [ローカル開発と API 変更ガイド](docs/api-integration.md)

## 目次

- [主な機能](#主な機能)
- [技術スタック](#技術スタック)
  - [フロントエンド](#フロントエンド)
  - [バックエンド](#バックエンド)
- [分析データの生成フロー](#分析データの生成フロー)
- [構文解析の仕組み](#構文解析の仕組み)
- [タグ付けの制約](#タグ付けの制約)
- [文の構成要素](#文の構成要素)
- [スクリーンショット](#スクリーンショット)
- [ライセンス](#ライセンス)

## 主な機能

- **英文の構文分析**では、主語・動詞・目的語・句・節などを特定し、詳細タグをまとめて、または個別に確認できます。
- **英文の構文エディター**では、30種類以上の文法タグで文の構造を可視化し、編集できます。追加した英文はブラウザーに保存されます。同じブラウザータブで上部の**編集**を選ぶと、最後に開いた英文が再び表示されます。
- **英文生成**では、入力したトピックに沿った英文をランダムに生成できます。

> [!NOTE]
> - 一部の短縮形は展開してから分析します（例 `I'll` → `I will`）。
> - 文脈によって意味が変わる `'s` と `'d` はそのまま残します。疑問符で終わる文では、`Can't we go?` のように `n't` も展開しません。
> - 数値の桁区切りに使われるカンマは取り除きます（例 `6,500` → `6500`）。

## 技術スタック

### フロントエンド

- **フレームワーク** · React + TypeScript
- **UI ライブラリ** · Chakra UI
- **CSS プリプロセッサー** · SCSS
- **状態管理** · Jotai / React Query
- **フォーム管理** · React Hook Form / Yup
- **アニメーション** · Framer Motion / Lottie

### バックエンド

- **フレームワーク** · Express + TypeScript
- **データベースとキャッシュ** · Redis（ioredis を使用）
- **構文分析** · OpenAI / LangChain

## 分析データの生成フロー

分析リクエストを受け取ると、入力値を検証してから Redis で分析1回分の利用枠を確保します。AI の応答を検証し、応答に含まれる分析範囲から構文構造を構成できない場合は、1回だけ再試行します。分析に成功した場合は検証済みのデータを返し、失敗した場合は返却可能な利用枠を戻します。

[分析リクエストのシーケンス図](README.md#분석-데이터-생성-흐름)

## 構文解析の仕組み

英文をトークンに分割し、ルートセグメントの下に子セグメントをツリー構造で配置します。各セグメントは開始位置と終了位置のトークンインデックスを保持します。文の構成要素を追加するときは、該当するトークン範囲を対象にセグメントを探し、必要に応じて新しいセグメントを作成したり、既存のセグメントを結合したりします。

1. 範囲が現在のセグメントと一致する場合は、そのセグメントに構成要素を追加します。
2. 範囲が現在のセグメントに含まれる場合は、その範囲を含む子セグメントを探します。
3. 範囲を含む子セグメントがない場合は、子セグメントを結合して新しいセグメントを作成します。
4. 子セグメントが一つもない場合は、新しいセグメントを作成します。

下の図は、`Global warming is a significant issue` のトークン範囲 `3-6`、`5-6`、`4-6` に構成要素を順に追加すると、セグメントがどう変わるかを示しています。

![構文解析でセグメントを作成・結合する流れ](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

## タグ付けの制約

タグは単語単位で付けます。文の階層構造を保つため、次の二つの制約があります。

- 手動編集では、同じ範囲に**同じタグ**を追加できるのは一度だけです。
- 既存の句や節と**一部だけ重なる範囲**にはタグを付けられません。交差を許すには、既存のセグメントを組み直す必要があります。

たとえば、`Global warming is a significant issue` に下のように `S`、`V`、`C` のタグが付いている場合、`warming is` や `is a significant` にはタグを付けられません。`Global warming is` のように、二つの構成要素を丸ごと含む範囲にはタグを付けられます。

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

許可: Global warming is / is a significant issue
禁止: warming is / is a / is a significant
```

## 文の構成要素

[文の構成要素の一覧を見る](docs/syntax-tags.ja.md)

## スクリーンショット

### ホーム画面

![ホーム画面](https://github.com/romantech/syntax-analyzer/assets/8604840/b09f7777-e0c9-48aa-9ad4-5de85e8eb106)

### 英文の構文分析フォーム

![英文の構文分析フォーム](https://github.com/romantech/syntax-analyzer/assets/8604840/1a2e169b-d4f8-4792-8816-be42cfb153f6)

### 英文の構文エディター

![英文の構文エディター](https://github.com/romantech/syntax-analyzer/assets/8604840/5eb8336b-fdc1-4ed0-aa0b-a88a7e576a57)

### ランダム英文生成

![ランダム英文生成](https://github.com/romantech/syntax-analyzer/assets/8604840/114fb4e4-e29a-4f65-a8c7-b9d963b39dbf)

## ライセンス

[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE)
