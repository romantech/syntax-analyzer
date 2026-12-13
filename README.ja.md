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

- **構文分析**：主語・動詞・目的語などの文の成分や、句・節の構造を図で示します。
- **翻訳・解説**：英文を翻訳し、主な単語や表現の意味と文法のポイントを解説します。
- **構文編集**：単語・句・節に文法タグを追加したり、分析結果を修正したりできます。
- **英文生成**：好きなテーマで英語の例文を生成できます。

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

分析リクエストを受け取ると、入力値を検証してから Redis で1回分の利用枠を確保します。続いて AI の応答を検証し、構文木を生成できない場合は1回だけ再試行します。分析に成功した場合は検証済みのデータを返し、失敗した場合は確保した利用枠のうち返却可能な分を戻します。

[分析リクエストのシーケンス図](README.md#분석-데이터-생성-흐름)

## 構文解析の仕組み

> [!NOTE]
> 正確に分析するため、一部の表現を自動で変換します。
> - 意味が明確な短縮形は元の形に戻してから分析します（例 `I'll` → `I will`）。
> - 数値の桁区切りに使われるカンマを取り除きます（例 `6,500` → `6500`）。

英文をトークンに分割し、ルートセグメントの下に子セグメントをツリー構造で配置します。各セグメントは開始位置と終了位置のトークンインデックスを保持します。文の構成要素を追加するときは、該当するトークン範囲を対象にセグメントを探し、必要に応じて新しいセグメントを作成したり、既存のセグメントを結合したりします。

1. 範囲が現在のセグメントと一致する場合は、そのセグメントに構成要素を追加します。
2. 範囲が現在のセグメントに含まれる場合は、その範囲を含む子セグメントを探します。
3. 子セグメントが一つもない場合は、新しいセグメントを作成します。
4. 子セグメントはあっても、どれも指定範囲全体を含まない場合は、その範囲内の子セグメントを結合して新しいセグメントを作成します。

下の図は、`Global warming is a significant issue` のトークン範囲 `3-6`、`5-6`、`4-6` に構成要素を順に追加すると、セグメントがどう変わるかを示しています。

![構文解析でセグメントを作成・結合する流れ](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

## タグ付けの制約

文の構成要素には、基本的に単語単位でタグを付けます。文の階層構造を保つため、次の二つの制約があります。

- **同じタグの重複禁止：** 同じ範囲に同じタグを複数回付けることはできません。
- **部分的な重なり（範囲の交差）の禁止：** 二つのタグの範囲が重なる場合、一方の範囲がもう一方の範囲を完全に含む必要があります。

たとえば、`Global warming is a significant issue` に下のように `S`、`V`、`C` のタグが付いている場合、`warming is` や `is a significant` にはタグを付けられません。`Global warming is` のように、二つの構成要素を丸ごと含む範囲にはタグを付けられます。

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

許可: Global warming is / is a significant issue
禁止: warming is / is a / is a significant
```

## 文の構成要素

使用できる文法タグと表記ルールは、[文の構成要素の一覧](docs/syntax-tags.ja.md)で確認できます。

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
