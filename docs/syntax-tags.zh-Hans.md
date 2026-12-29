# 句子成分列表

[한국어](syntax-tags.md) · [English](syntax-tags.en.md) · [简体中文](syntax-tags.zh-Hans.md) · [日本語](syntax-tags.ja.md)

AI 分析和句法编辑器使用以下标签来展示英语句子的结构。

## 标签显示方式

- **标签说明：** 在标签选择列表和句子中显示各个标签的说明。
- **缩写：** 以缩写形式显示标签名称，说明中也会显示全称。
- **详细标签：** 点击标签旁的箭头可展开或收起下级标签，也可以选择 **展开所有标签** 一次展开句中的全部下级标签。

## 标签列表

表中的“类型”对应编辑器中的分类（`常用`→`token`、`短语`→`phrase`、`从句和分句`→`clause`）。主语等基本类型为 `token` 的标签跨越多个单词时，分析结果中的类型显示为 `token-group`。

| 标签           | 缩写       | 类型     | 说明                                             |
| :------------- | :--------- | :------- | :----------------------------------------------- |
| 主语           | `s`        | `token`  | 表示句子所陈述的人或事物的单词或短语             |
| 动词           | `v`        | `token`  | 表示动作或状态的词                               |
| 情态动词       | `mod`      | `token`  | 与其他动词连用，表示可能、义务、推测等含义的动词 |
| 宾语           | `o`        | `token`  | 受动词所表达的动作或状态影响的单词或短语         |
| 间接宾语       | `i.o.`     | `token`  | 表示动作接受者或受益者的单词或短语               |
| 直接宾语       | `d.o.`     | `token`  | 直接受到动词动作影响的单词或短语                 |
| 介词宾语       | `prp.o.`   | `token`  | 跟在介词后面充当其宾语的单词或短语               |
| 补语           | `c`        | `token`  | 描述主语或宾语，或补足其含义的单词或短语         |
| 宾语补足语     | `o.c.`     | `token`  | 描述宾语或补足其含义的单词或短语                 |
| 主语补足语     | `s.c.`     | `token`  | 说明主语的身份或状态的成分                       |
| 状语           | `advl`     | `token`  | 为小句补充时间、地点、方式或原因等信息的成分     |
| 处所补足语     | `loc.c.`   | `token`  | 表示动词所要求的地点或方向的成分                 |
| 完成体助动词   | `perf.aux` | `token`  | 与过去分词搭配构成完成体的 `have`                |
| 进行体助动词   | `prog.aux` | `token`  | 与现在分词搭配构成进行体的 `be`                  |
| 被动语态助动词 | `pass.aux` | `token`  | 与过去分词搭配构成被动语态的 `be`                |
| do 助动词      | `do.aux`   | `token`  | 用于构成疑问句、否定句或表示强调的 `do`          |
| 带 to 的不定式 | `to-inf`   | `token`  | 由 `to` 和动词原形构成的形式                     |
| 动名词         | `g`        | `token`  | 用作名词的动词 `-ing` 形式                       |
| 分词           | `pt`       | `token`  | 动词的现在分词或过去分词形式                     |
| 过去分词       | `p.p.`     | `token`  | 用于构成完成体、被动语态等的动词形式             |
| 连词           | `conj`     | `token`  | 连接单词、短语或分句的词                         |
| 副词           | `adv`      | `token`  | 修饰动词、形容词或副词的词                       |
| 比较级形容词   | `comp.adj` | `token`  | 表示性质或状态程度比较的形容词形式               |
| 形容词         | `adj`      | `token`  | 表示性质或状态的词                               |
| 介词           | `prep`     | `token`  | 表示宾语与句中其他成分之间关系的词               |
| 疑问代词       | `int.pron` | `token`  | 在直接或间接疑问句中询问人或事物的代词           |
| 关系代词       | `rel.pron` | `token`  | 指代先行词，在关系从句中作主语或宾语的代词       |
| 限定词         | `det`      | `token`  | 限定名词所指对象的词，如冠词                     |
| 分词短语       | `pt.phr`   | `phrase` | 由分词及其相关成分构成的短语                     |
| 介词短语       | `prp.phr`  | `phrase` | 由介词及其宾语构成的短语                         |
| 名词短语       | `n.phr`    | `phrase` | 由名词及其修饰语构成的短语                       |
| 副词短语       | `adv.phr`  | `phrase` | 在句中起副词作用的短语                           |
| 动词短语       | `v.phr`    | `phrase` | 在句中起动词作用的短语                           |
| 形容词短语     | `adj.phr`  | `phrase` | 在句中起形容词作用的短语                         |
| 动名词短语     | `g.phr`    | `phrase` | 由动名词及其相关词语构成的短语                   |
| 不定式短语     | `inf.phr`  | `phrase` | 由带 to 的不定式及其相关成分构成的短语           |
| 并列分句       | `co.cl`    | `clause` | 两个或更多语法地位相同的分句之一                 |
| 平行分句       | `p.cl`     | `clause` | 两个或更多语法结构相同的分句之一                 |
| 名词性从句     | `n.cl`     | `clause` | 在句中起名词作用的从句                           |
| 形容词性从句   | `adj.cl`   | `clause` | 在句中起形容词作用的从句                         |
| 状语从句       | `adv.cl`   | `clause` | 在句中起副词作用的从句                           |
| 插入分句       | `i.cl`     | `clause` | 插入另一分句中的分句                             |
| 关系从句       | `rel.cl`   | `clause` | 补充说明主句中相关成分的从句                     |
| 从属分句       | `dep.cl`   | `clause` | 依赖另一分句才能表达完整含义的分句               |
| 独立分句       | `ind.cl`   | `clause` | 能够独立表达完整含义的分句                       |

## AI 分析示例

### 介词短语

如果分句层级的介词短语没有单独的功能标签，默认视图会显示 `介词短语` 标签。展开 `said to staff` 中的 `to staff`，即可看到 `staff` 上的 `介词宾语` 标签。

### 介词和连词后的 `-ing` 形式

`after locking the door` 和 `when locking the door` 都表示动作发生的时间，因此都标为`状语`。根据结构，还会显示以下标签。

- `after locking the door` 是`介词短语`。动名词短语 `locking the door` 作介词 `after` 的宾语。`before` 和 `without` 后的动名词短语也按此方式分析。
- `when locking the door` 是省略了主语和 be 动词的`状语从句`。`when` 是连词，`locking` 是现在分词。`while` 后的分词短语也按此方式分析。

### 引导名词性从句的连词

在 `She said that he left.` 中，`that` 引导名词性从句 `that he left`，默认视图将 `that` 标为 `连词`。

### 关系代词

在 `Leo has noticed a sign that points to the station.` 中，选择 **展开所有标签** 后，`that` 上会同时显示 `主语` 和 `关系代词`。`to the station` 是表示路标所指目标的 `介词短语`，这里不将它归为地点状语或必需的补语。在 `a sign that Leo noticed` 中，`Leo` 是主语，`that` 标为 `宾语` 和 `关系代词`。

### 主语和名词短语

在 `The volunteers will pack lunches together tomorrow.` 中，整个 `The volunteers` 是主语。展开主语标签后，可以看到 `The volunteers` 上的 `名词短语` 标签和 `The` 上的 `限定词` 标签。

### 连续句子中的主语和宾语

> Money played a part in their decision to get divorced. It had an influence on their decision to split up.

- `Money` 和 `It` 都是单词主语，因此只标注 `主语`，省略 `名词短语`。
- 在固定搭配 `play a part in` 中，`a part` 是 `宾语`，`in their decision to get divorced` 单独标为 `介词短语`。
- 在 `influence on` 中，`on` 引导的短语说明影响的对象，因此归入名词短语内部，将 `an influence on their decision to split up` 整体标为 `宾语`。
- 这里的 `get divorced` 视为状态变化，给 `divorced` 标注 `形容词` 和 `主语补足语`。在 `get arrested by police` 这类动作明确的被动语态中，给 `arrested` 标注 `动词` 和 `过去分词`。
- `to split up` 是 `不定式短语`。短语动词 `split up` 合并标为一个 `动词`，不为 `up` 单独添加标签。

### 动词短语和主语补足语

在 `Because the trail was steep, Maya chose the slower route.` 中，`was` 是动词，`steep` 是主语补足语，描述主语 `the trail` 的状态。`was steep` 整体标为 `动词短语`。

### 助动词和完成体

- 在 `She has been studying.` 中，即使折叠动词标签，`has` 上的 `完成体助动词` 标签和 `been` 上的 `进行体助动词` 标签仍会显示。
- 在 `A fresh scent has lingered in the kitchen since breakfast.` 中，`动词` 标签覆盖整个 `has lingered`。选择 **展开所有标签** 后，可以看到 `has` 上的 `完成体助动词` 标签，以及 `lingered` 上的 `动词` 和 `过去分词` 标签。现在时的 `has` 与过去分词 `lingered` 一起构成现在完成时。
- 在 `A fresh scent lingered.` 中，`lingered` 是一般过去时形式，因此只显示 `动词` 标签。

### 比较级形容词

- 在 `Maya chose the slower route.` 中，选择 **展开所有标签** 后，可以看到 `the slower route` 上的 `名词短语` 和 `宾语` 标签，以及 `slower` 上的 `比较级形容词` 标签。
- 用 `more` 或 `less` 构成比较级时，标签会将其与形容词一起标出，如 `more dangerous`。
