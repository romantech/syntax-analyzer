# 英语句法分析器与编辑器

[한국어](README.md) · [English](README.en.md) · [简体中文](README.zh-Hans.md) · [日本語](README.ja.md)

![Syntax Analyzer](https://github.com/romantech/syntax-analyzer/assets/8604840/747803a5-7670-4c18-99b8-07c4245b5312)

Syntax Analyzer 是一款可自动分析英语句子结构并编辑分析结果的网页应用。

- [打开应用](https://syntax-analyzer.romantech.net/zh-Hans)
- [API 文档](apps/api/README.md)
- [本地开发与 API 变更指南](docs/api-integration.md)
- [产品分析（PostHog）运营指南](docs/product-analytics.md)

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

- **句法分析**：直观展示主语、动词、宾语等句子成分以及短语和从句的结构。
- **翻译与讲解**：翻译英文句子，并讲解重点词汇、表达和语法要点。重点词汇还会标注美式发音（国际音标 IPA）。查看示例句子的翻译和讲解不消耗每日使用次数。
- **句法编辑**：可以为单词、短语和从句添加语法标签，也可以修改分析结果。
- **保存图片**：可以折叠或展开详细标签后保存为 PNG 图片。如果只展开了部分标签，也可以保留当前显示状态。
- **句子生成**：可以根据自己感兴趣的主题生成英语例句。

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

收到分析请求后，API 会先验证输入，然后在 Redis 中预留 1 次分析额度。接着，API 会验证 AI 的响应，如果无法据此生成句法结构，就重试一次。分析成功时，API 会返回经过验证的数据，失败时则退还符合条件的预留额度。

[分析请求时序图](README.md#분석-데이터-생성-흐름)

## 句法解析器的工作原理

> [!NOTE]
> 为了提高分析的准确性，系统会自动转换部分表达形式。
> - 将含义明确的缩写形式展开后再进行分析（例如 `I'll` → `I will`）。
> - 移除数字中的千位分隔逗号（例如 `6,500` → `6500`）。

解析器将句子拆成词元，并在根片段下以树状结构组织子片段。每个片段记录起止词元的索引。添加句子成分时，解析器根据词元范围查找对应的片段，按需创建新片段或合并已有片段。

1. 如果范围与当前片段完全一致，将该成分添加到当前片段。
2. 如果范围包含在当前片段内，查找包含该范围的子片段。
3. 如果没有子片段，直接创建新片段。
4. 如果有子片段，但没有一个能完整包含该范围，则将该范围内的子片段合并为一个新片段。

下图以 `Global warming is a significant issue` 为例，展示依次在词元索引范围 `3-6`、`5-6`、`4-6` 添加句子成分时，片段如何变化。

![句法解析器创建和合并片段的过程](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

## 标签标注规则

在桌面端用键盘选择标签后，焦点会移到第一个单词。使用左右方向键移动，在首尾单词上分别按 Enter。只标注一个单词时，在该词上按两次 Enter。按 Esc 取消选择。在触摸屏上，取消范围选择后轻点“完成”，或再次选择同一标签，即可结束标注。保存的示例标注会保留到刷新当前标签页为止。

句子成分通常以单词为单位进行标注。为保持句子的层级结构，标注时需遵守以下两条规则。

- **禁止重复添加相同标签：** 不能在同一范围内重复添加同一标签。
- **禁止部分重叠（范围交叉）：** 如果两个标签的范围重叠，其中一个范围必须完全包含另一个范围。

例如，`Global warming is a significant issue` 已如下所示标注了 `S`、`V`、`C`，因此无法为 `warming is` 或 `is a significant` 添加标签。像 `Global warming is` 这样完整包含两个句子成分的范围可以添加标签。

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

允许: Global warming is / is a significant issue
禁止: warming is / is a / is a significant
```

## 句子成分列表

有关支持的句子成分标签和标注规则，请参阅[句子成分列表](docs/syntax-tags.zh-Hans.md)。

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
