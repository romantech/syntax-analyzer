# 英语句法分析器与编辑器

[한국어](README.md) · [English](README.en.md) · [简体中文](README.zh-Hans.md) · [日本語](README.ja.md)

![Syntax Analyzer](https://github.com/romantech/syntax-analyzer/assets/8604840/747803a5-7670-4c18-99b8-07c4245b5312)

Syntax Analyzer 是一款可自动分析英语句子结构并编辑分析结果的网页应用。

- [打开应用](https://syntax-analyzer.romantech.net/)
- [API 文档](apps/api/README.md)
- [本地开发与 API 变更指南](docs/api-integration.md)

## 目录

- [主要功能](#主要功能)
- [技术栈](#技术栈)
  - [前端](#前端)
  - [后端](#后端)
- [分析数据生成流程](#分析数据生成流程)
- [句法解析器的工作原理](#句法解析器的工作原理)
- [标签标注规则](#标签标注规则)
- [句子成分列表](#句子成分列表)
- [屏幕截图](#屏幕截图)
- [许可证](#许可证)

## 主要功能

- 使用**英语句法分析**识别主语、动词、宾语、短语和从句，可一次查看全部详细标签，也可按成分查看。
- 使用**英语句法编辑器**，可以用 30 多种语法标签呈现和编辑句子结构。你添加的句子会保存在浏览器中。在同一个浏览器标签页中，点击顶部的**编辑器**即可重新打开上次查看的句子。
- 使用**英语句子生成**，可根据输入的主题随机生成句子。

AI 句法分析结果会自动保存。手动修改标签后，请点击保存按钮。翻译和讲解会按界面语言保存在当前浏览器中，再次查看不会消耗次数。

> [!NOTE]
> - 分析前会展开部分缩写形式（例如 `I'll` → `I will`）。
> - `'s` 和 `'d` 的含义取决于上下文，因此会保留原样。以问号结尾的句子也会保留 `n't`，例如 `Can't we go?`。
> - 会移除数字中用作千位分隔符的逗号（例如 `6,500` → `6500`）。

## 技术栈

### 前端

- **框架** · React + TypeScript
- **UI 库** · Chakra UI
- **CSS 预处理器** · SCSS
- **状态管理** · Jotai / React Query
- **表单处理** · React Hook Form / Yup
- **动画** · Framer Motion / Lottie

### 后端

- **框架** · Express + TypeScript
- **数据库与缓存** · Redis（使用 ioredis）
- **句法分析** · OpenAI / LangChain

## 分析数据生成流程

收到分析请求后，API 会先验证输入，再在 Redis 中预留 1 次分析额度。API 会验证 AI 的响应，如果无法根据响应中的分析范围构建句法结构，就重试一次。分析成功时，API 会返回经过验证的数据；分析失败时，API 会退还符合条件的预留额度。

[分析请求时序图](README.md#분석-데이터-생성-흐름)

## 句法解析器的工作原理

解析器将句子拆成词元，并在根片段下以树状结构组织子片段。每个片段记录起止词元的索引。添加句子成分时，解析器根据词元范围查找对应的片段，按需创建新片段或合并已有片段。

1. 如果范围与当前片段完全一致，将该成分添加到当前片段。
2. 如果范围包含在当前片段内，查找包含该范围的子片段。
3. 如果没有子片段包含该范围，合并子片段以创建新片段。
4. 如果没有任何子片段，直接创建新片段。

下图以 `Global warming is a significant issue` 为例，展示依次在词元索引范围 `3-6`、`5-6`、`4-6` 添加句子成分时，片段如何变化。

![句法解析器创建和合并片段的过程](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

## 标签标注规则

标签以完整单词为单位。以下两条规则用于维持句子的层级结构。

- 手动编辑时，同一范围内的**同一标签**只能添加一次。
- 与已有短语或从句**仅部分重叠**的范围无法添加标签。允许这种交叉就需要重建已有片段。

例如，`Global warming is a significant issue` 已如下所示标注了 `S`、`V`、`C`，因此无法为 `warming is` 或 `is a significant` 添加标签。像 `Global warming is` 这样完整包含两个句子成分的范围可以添加标签。

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

允许: Global warming is / is a significant issue
禁止: warming is / is a / is a significant
```

## 句子成分列表

[查看句子成分列表](docs/syntax-tags.zh-Hans.md)

## 屏幕截图

### 首页

![首页](https://github.com/romantech/syntax-analyzer/assets/8604840/b09f7777-e0c9-48aa-9ad4-5de85e8eb106)

### 英语句法分析表单

![英语句法分析表单](https://github.com/romantech/syntax-analyzer/assets/8604840/1a2e169b-d4f8-4792-8816-be42cfb153f6)

### 英语句法编辑器

![英语句法编辑器](https://github.com/romantech/syntax-analyzer/assets/8604840/5eb8336b-fdc1-4ed0-aa0b-a88a7e576a57)

### 随机句子生成器

![随机句子生成器](https://github.com/romantech/syntax-analyzer/assets/8604840/114fb4e4-e29a-4f65-a8c7-b9d963b39dbf)

## 许可证

[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE)
