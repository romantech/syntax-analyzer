# 文の構成要素

[한국어](syntax-tags.md) · [English](syntax-tags.en.md) · [简体中文](syntax-tags.zh-Hans.md) · [日本語](syntax-tags.ja.md)

AI分析と構文エディターでは、次のタグを使って英文の構造を示します。

## タグの表示方法

- **タグの説明：** タグの選択リストと文中に各タグの説明を表示します。
- **略称：** タグ名を略称で表示し、説明には正式名称も表示します。
- **詳細タグ：** タグの横にある矢印で下位のタグを展開したり折りたたんだりでき、**すべてのタグを展開** で文中の下位タグをまとめて表示することもできます。

## タグ一覧

表の「種類」はエディターの分類（`一般`→`token`、`句`→`phrase`、`節`→`clause`）に対応する基本タイプです。主語など、基本タイプが `token` のタグが複数の単語にまたがる場合、分析結果では `token-group` と表示されます。

| ラベル         | 略称       | 種類     | 説明                                                   |
| :------------- | :--------- | :------- | :----------------------------------------------------- |
| 主語           | `s`        | `token`  | 文が誰や何について述べているかを示す語や句             |
| 動詞           | `v`        | `token`  | 動作や状態を表す語                                     |
| 法助動詞       | `mod`      | `token`  | 他の動詞とともに使い、可能・義務・推量などを表す助動詞 |
| 目的語         | `o`        | `token`  | 動詞が表す動作や状態の影響を受ける語や句               |
| 間接目的語     | `i.o.`     | `token`  | 動作の受け手などを示す語や句                           |
| 直接目的語     | `d.o.`     | `token`  | 動作の直接の対象となる語や句                           |
| 前置詞の目的語 | `prp.o.`   | `token`  | 前置詞の後に置かれ、その目的語となる語や句             |
| 補語           | `c`        | `token`  | 主語や目的語を説明し、その意味を補う語や句             |
| 目的格補語     | `o.c.`     | `token`  | 目的語を説明し、その意味を補う語や句                   |
| 主格補語       | `s.c.`     | `token`  | 主語が何であるか、どのような状態かを表す成分           |
| 副詞的修飾語   | `advl`     | `token`  | 時・場所・方法・理由などの情報を節に付け加える成分     |
| 場所補語       | `loc.c.`   | `token`  | 動詞が必要とする場所や方向を表す成分                   |
| 完了の助動詞   | `perf.aux` | `token`  | 過去分詞とともに完了形をつくる `have`                  |
| 進行の助動詞   | `prog.aux` | `token`  | 現在分詞とともに進行形をつくる `be`                    |
| 受動の助動詞   | `pass.aux` | `token`  | 過去分詞とともに受動態をつくる `be`                    |
| do の助動詞    | `do.aux`   | `token`  | 疑問文・否定文・強調に用いる `do`                      |
| to不定詞       | `to-inf`   | `token`  | `to` と動詞の原形を組み合わせた形                      |
| 動名詞         | `g`        | `token`  | 名詞として使われる動詞の `-ing` 形                     |
| 分詞           | `pt`       | `token`  | 動詞の現在分詞または過去分詞の形                       |
| 過去分詞       | `p.p.`     | `token`  | 完了形や受動態などに使う動詞の形                       |
| 接続詞         | `conj`     | `token`  | 語・句・節をつなぐ語                                   |
| 副詞           | `adv`      | `token`  | 動詞・形容詞・副詞を修飾する語                         |
| 比較級の形容詞 | `comp.adj` | `token`  | 性質や状態の程度を比べる形容詞の形                     |
| 形容詞         | `adj`      | `token`  | 性質や状態を表す語                                     |
| 前置詞         | `prep`     | `token`  | 目的語と文のほかの要素との関係を表す語                 |
| 疑問代名詞     | `int.pron` | `token`  | 直接疑問文や間接疑問文で人や物を尋ねる代名詞           |
| 関係代名詞     | `rel.pron` | `token`  | 先行詞を指し、関係節の中で主語や目的語などを担う代名詞 |
| 限定詞         | `det`      | `token`  | 冠詞など、名詞が指す対象を限定する語                   |
| 分詞句         | `pt.phr`   | `phrase` | 分詞とそれに関係する要素からなる句                     |
| 前置詞句       | `prp.phr`  | `phrase` | 前置詞とその目的語からなる句                           |
| 名詞句         | `n.phr`    | `phrase` | 名詞とその修飾語からなる句                             |
| 副詞句         | `adv.phr`  | `phrase` | 文の中で副詞の働きをする句                             |
| 動詞句         | `v.phr`    | `phrase` | 文の中で動詞の働きをする句                             |
| 形容詞句       | `adj.phr`  | `phrase` | 文の中で形容詞の働きをする句                           |
| 動名詞句       | `g.phr`    | `phrase` | 動名詞とそれに関係する語からなる句                     |
| 不定詞句       | `inf.phr`  | `phrase` | to不定詞とそれに関係する要素からなる句                 |
| 等位節         | `co.cl`    | `clause` | 対等な関係にある二つ以上の節の一つ                     |
| 並行節         | `p.cl`     | `clause` | 同じ文法構造を持つ二つ以上の節の一つ                   |
| 名詞節         | `n.cl`     | `clause` | 文の中で名詞の働きをする節                             |
| 形容詞節       | `adj.cl`   | `clause` | 文の中で形容詞の働きをする節                           |
| 副詞節         | `adv.cl`   | `clause` | 文の中で副詞の働きをする節                             |
| 挿入節         | `i.cl`     | `clause` | 別の節の中に挿入された節                               |
| 関係節         | `rel.cl`   | `clause` | 主節にある要素について詳しく説明する節                 |
| 従属節         | `dep.cl`   | `clause` | 完全な意味を持つために別の節を必要とする節             |
| 独立節         | `ind.cl`   | `clause` | 単独で完全な意味を持つ節                               |

## AI分析の例

### 前置詞句

節レベルの前置詞句に役割を示すタグが別に付いていない場合、初期表示では `前置詞句` と表示されます。`said to staff` の `to staff` を展開すると、`staff` に `前置詞の目的語` タグが表示されます。

### 前置詞・接続詞の後の `-ing`

`after locking the door` と `when locking the door` はどちらも動作の時を表す `副詞的修飾語` です。構造に応じて次のタグも表示します。

- `after locking the door` は `前置詞句` です。動名詞句 `locking the door` が前置詞 `after` の目的語です。`before` や `without` の後の動名詞句も同様に分析します。
- `when locking the door` は主語と be 動詞が省略された `副詞節` です。`when` は接続詞で、`locking` は現在分詞です。`while` の後の分詞句も同様に分析します。

### 名詞節を導く接続詞

`She said that he left.` では、名詞節 `that he left` を導く `that` に、初期表示で `接続詞` タグが付きます。

### 関係代名詞

`Leo has noticed a sign that points to the station.` で **すべてのタグを展開** を選ぶと、`that` に `主語` と `関係代名詞` が表示されます。`to the station` は標識が指す対象を表す `前置詞句` です。ここでは場所を表す副詞句や必須の補語には分類しません。`a sign that Leo noticed` では、主語は `Leo` で、`that` には `目的語` と `関係代名詞` が表示されます。

### 主語と名詞句

`The volunteers will pack lunches together tomorrow.` では、`The volunteers` 全体が主語です。主語タグを展開すると、`The volunteers` に `名詞句`、`The` に `限定詞` のタグが表示されます。

### 連続する文の主語と目的語

> Money played a part in their decision to get divorced. It had an influence on their decision to split up.

- `Money` と `It` はそれぞれ1語の主語なので、`主語` のみを表示し `名詞句` は省略します。
- 慣用表現 `play a part in` では `a part` が `目的語` になり、`in their decision to get divorced` は別の `前置詞句` として表示します。
- `influence on` の `on` 以下は影響の対象を表すため名詞句に含め、`an influence on their decision to split up` 全体を `目的語` とします。
- ここでの `get divorced` は状態の変化とみなし、`divorced` に `形容詞` と `主格補語` を付けます。`get arrested by police` のように動作が明確な受動態では、`arrested` に `動詞` と `過去分詞` を付けます。
- `to split up` は `不定詞句` です。句動詞 `split up` を一つの `動詞` としてまとめ、`up` に個別のタグは付けません。

### 動詞句と主格補語

`Because the trail was steep, Maya chose the slower route.` では、`was` が動詞で、`steep` は主語 `the trail` の状態を説明する主格補語です。`was steep` 全体に `動詞句` タグが付きます。

### 助動詞と完了形

- `She has been studying.` では、動詞タグを折りたたんでも、`has` の `完了の助動詞` タグと `been` の `進行の助動詞` タグは表示されたままです。
- `A fresh scent has lingered in the kitchen since breakfast.` では、`has lingered` 全体に `動詞` タグが付きます。**すべてのタグを展開** を選ぶと、`has` に `完了の助動詞`、`lingered` に `動詞` と `過去分詞` のタグが表示されます。現在形の `has` と過去分詞の `lingered` で現在完了形を作ります。
- `A fresh scent lingered.` の `lingered` は単純過去形なので、`動詞` タグだけが表示されます。

### 比較級の形容詞

- `Maya chose the slower route.` で **すべてのタグを展開** を選ぶと、`the slower route` に `名詞句` と `目的語`、`slower` に `比較級の形容詞` のタグが表示されます。
- `more dangerous` のように `more` や `less` で比較級を作る場合は、形容詞とまとめて一つのタグで表示します。
