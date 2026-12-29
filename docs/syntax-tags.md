# 문장 성분 목록

[한국어](syntax-tags.md) · [English](syntax-tags.en.md) · [简体中文](syntax-tags.zh-Hans.md) · [日本語](syntax-tags.ja.md)

AI 분석과 구문 편집기는 아래 태그를 사용해 영어 문장의 구조를 표시합니다.

## 태그 표시 방식

- **태그 설명:** 선택 목록과 문장에서 각 태그의 설명을 표시합니다.
- **약칭:** 태그 이름을 짧게 표시하며, 설명에는 전체 이름도 함께 나타납니다.
- **상세 태그:** 태그 옆 화살표를 눌러 하위 태그를 펼치거나 접을 수 있습니다. **전체 태그 펼치기**로 문장의 모든 하위 태그를 한 번에 펼칠 수도 있습니다.

## 태그 목록

표의 `타입`은 편집기 분류(`일반`→`token`, `구`→`phrase`, `절`→`clause`)에 해당하는 기본 분류입니다. 주어처럼 기본 타입이 `token`인 태그가 여러 단어에 걸치면 분석 결과에서는 `token-group`으로 표시됩니다.

| 라벨          | 약칭       | 타입     | 설명                                                         |
| :------------ | :--------- | :------- | :----------------------------------------------------------- |
| 주어          | `s`        | `token`  | 문장의 주체를 나타내는 단어나 구                             |
| 동사          | `v`        | `token`  | 문장의 동작이나 상태를 나타내는 단어                         |
| 조동사        | `mod`      | `token`  | 다른 동사와 함께 쓰여 가능·의무·추측 등의 의미를 더하는 동사 |
| 목적어        | `o`        | `token`  | 동사의 동작이나 상태에 영향을 받는 단어나 구                 |
| 간접 목적어   | `i.o.`     | `token`  | 동사의 동작이 미치는 대상을 나타내는 단어나 구               |
| 직접 목적어   | `d.o.`     | `token`  | 동사의 동작이 직접적으로 영향을 주는 단어나 구               |
| 전치사 목적어 | `prp.o.`   | `token`  | 전치사 뒤에 와 대상이 되는 단어나 구                         |
| 보어          | `c`        | `token`  | 주어나 목적어를 설명하거나 보완하는 단어나 구                |
| 목적격 보어   | `o.c.`     | `token`  | 목적어를 설명하거나 보완하는 단어나 구                       |
| 주격 보어     | `s.c.`     | `token`  | 주어가 무엇인지 또는 어떤 상태인지 설명하는 성분             |
| 부사어        | `advl`     | `token`  | 절에 시간, 장소, 방법, 이유 등의 정보를 덧붙이는 성분        |
| 장소 보어     | `loc.c.`   | `token`  | 동사가 요구하는 장소나 방향을 나타내는 성분                  |
| 완료 조동사   | `perf.aux` | `token`  | 과거분사와 함께 완료형을 만드는 `have`                       |
| 진행 조동사   | `prog.aux` | `token`  | 현재분사와 함께 진행형을 만드는 `be`                         |
| 수동 조동사   | `pass.aux` | `token`  | 과거분사와 함께 수동태를 만드는 `be`                         |
| do 조동사     | `do.aux`   | `token`  | 의문문, 부정문, 강조에 쓰이는 `do`                           |
| to 부정사     | `to-inf`   | `token`  | `to`와 동사 원형이 결합한 형태                               |
| 동명사        | `g`        | `token`  | 동사에 `-ing`를 붙여 명사로 사용하는 형태                    |
| 분사          | `pt`       | `token`  | 동사의 과거분사나 현재분사 형태                              |
| 과거분사      | `p.p.`     | `token`  | 완료형이나 수동태 등에 쓰이는 동사 형태                      |
| 접속사        | `conj`     | `token`  | 단어, 구, 절을 문법적으로 연결하는 단어                      |
| 부사          | `adv`      | `token`  | 동사, 형용사, 부사를 수식하는 단어                           |
| 비교급 형용사 | `comp.adj` | `token`  | 성질이나 상태의 정도를 비교하는 형용사 형태                  |
| 형용사        | `adj`      | `token`  | 성질이나 상태를 나타내는 단어                                |
| 전치사        | `prep`     | `token`  | 목적어와 문장의 다른 성분 사이의 관계를 나타내는 단어        |
| 의문대명사    | `int.pron` | `token`  | 직접 또는 간접 의문문에서 사람이나 사물을 묻는 대명사        |
| 관계대명사    | `rel.pron` | `token`  | 선행사를 가리키며 관계절에서 주어나 목적어 등을 맡는 대명사  |
| 한정사        | `det`      | `token`  | 관사처럼 명사가 가리키는 대상을 한정하는 단어                |
| 분사구        | `pt.phr`   | `phrase` | 분사와 관련 구성 요소로 이루어진 구                          |
| 전치사구      | `prp.phr`  | `phrase` | 전치사와 전치사 목적어로 이루어진 구                         |
| 명사구        | `n.phr`    | `phrase` | 명사와 관련 수식어로 이루어진 구                             |
| 부사구        | `adv.phr`  | `phrase` | 문장 내에서 부사 역할을 하는 구                              |
| 동사구        | `v.phr`    | `phrase` | 문장 내에서 동사 역할을 하는 구                              |
| 형용사구      | `adj.phr`  | `phrase` | 문장 내에서 형용사 역할을 하는 구                            |
| 동명사구      | `g.phr`    | `phrase` | 동명사와 관련 구성 요소로 이루어진 구                        |
| 부정사구      | `inf.phr`  | `phrase` | to 부정사와 관련 구성 요소로 이루어진 구                     |
| 등위절        | `co.cl`    | `clause` | 동일한 중요도를 가진 두 개 이상의 절                         |
| 병렬절        | `p.cl`     | `clause` | 동일한 문법 구조를 갖는 두 개 이상의 절                      |
| 명사절        | `n.cl`     | `clause` | 문장에서 명사 역할을 하는 절                                 |
| 형용사절      | `adj.cl`   | `clause` | 문장에서 형용사 역할을 하는 절                               |
| 부사절        | `adv.cl`   | `clause` | 문장에서 부사 역할을 하는 절                                 |
| 삽입절        | `i.cl`     | `clause` | 다른 절 속에 삽입된 절                                       |
| 관계절        | `rel.cl`   | `clause` | 주절에 관계된 세부 정보를 제공하는 절                        |
| 종속절        | `dep.cl`   | `clause` | 다른 절에 의존하여 단독으로 완전한 의미를 갖지 못하는 절     |
| 독립절        | `ind.cl`   | `clause` | 독립적으로 완전한 의미를 가진 절                             |

## AI 분석 예시

### 전치사구

절 수준의 전치사구에 별도의 역할 태그가 없으면 기본 보기에 `전치사구`가 표시됩니다. `said to staff`에서 `to staff`를 펼치면 `staff`에 `전치사 목적어` 태그가 표시됩니다.

### 전치사·접속사 뒤의 `-ing`

`after locking the door`와 `when locking the door`는 모두 동작의 시점을 나타내는 `부사어`입니다. 구조에 따라 다음 태그를 함께 표시합니다.

- `after locking the door`는 `전치사구`입니다. `after`는 전치사이고 `locking the door`는 전치사 목적어인 동명사구입니다. `before`와 `without` 뒤의 동명사구도 같은 방식으로 분석합니다.
- `when locking the door`는 주어와 be동사가 생략된 `부사절`입니다. `when`은 접속사이고 `locking`은 현재분사입니다. `while` 뒤의 분사구도 같은 방식으로 분석합니다.

### 명사절 접속사

`She said that he left.`에서 명사절 `that he left`를 이끄는 `that`은 기본 보기에서 `접속사`로 표시됩니다.

### 관계대명사

`Leo has noticed a sign that points to the station.`에서 **전체 태그 펼치기**를 누르면 `that`에 `주어`와 `관계대명사`가 함께 표시됩니다. `to the station`은 표지판이 가리키는 대상을 나타내는 `전치사구`입니다. 여기서는 장소 부사어나 필수 보어로 분류하지 않습니다. `a sign that Leo noticed`에서는 `Leo`가 주어이고 `that`에는 `목적어`와 `관계대명사`가 표시됩니다.

### 주어와 명사구

`The volunteers will pack lunches together tomorrow.`에서 `The volunteers` 전체가 주어입니다. 주어의 상세 태그를 펼치면 `The volunteers`에 `명사구`, `The`에 `한정사` 태그가 표시됩니다.

### 연속된 문장의 주어와 목적어

> Money played a part in their decision to get divorced. It had an influence on their decision to split up.

- `Money`와 `It`은 각각 한 단어로 된 주어입니다. 두 단어 모두 `주어`만 표시하고 `명사구`는 생략합니다.
- ‘~에 한몫하다’라는 뜻의 `play a part in`에서는 `a part`가 목적어이고, `in their decision to get divorced`는 별도의 전치사구입니다.
- `influence on`에서 `on` 이하는 영향이 미치는 대상을 나타냅니다. 이 전치사구를 명사구에 포함해 `an influence on their decision to split up` 전체를 목적어로 봅니다.
- 여기서는 `get divorced`를 상태 변화로 보고 `divorced`에 `형용사`와 `주격 보어`를 붙입니다. `get arrested by police`처럼 행위가 분명한 수동태에서는 `arrested`에 `동사`와 `과거분사`를 붙입니다.
- `to split up`은 부정사구입니다. ‘헤어지다’라는 뜻의 `split up`을 하나의 동사로 묶고 `up`에 별도 태그를 붙이지 않습니다.

### 동사구와 주격 보어

`Because the trail was steep, Maya chose the slower route.`에서 `was`는 동사이고 `steep`은 주어 `the trail`의 상태를 설명하는 주격 보어입니다. 두 단어를 합친 `was steep`에는 `동사구` 태그가 표시됩니다.

### 조동사와 완료형

- `She has been studying.`에서는 동사 태그를 접어도 `has`에 `완료 조동사`, `been`에 `진행 조동사` 태그가 표시됩니다.
- `A fresh scent has lingered in the kitchen since breakfast.`에서는 `has lingered` 전체에 `동사` 태그가 붙습니다. **전체 태그 펼치기**를 누르면 `has`에 `완료 조동사`, `lingered`에 `동사`와 `과거분사` 태그가 표시됩니다. 현재형 `has`와 과거분사 `lingered`가 함께 현재완료를 만듭니다.
- `A fresh scent lingered.`에서 `lingered`는 단순 과거형이므로 `동사` 태그만 표시됩니다.

### 비교급 형용사

- `Maya chose the slower route.`에서 **전체 태그 펼치기**를 누르면 `the slower route`에 `명사구`와 `목적어`, `slower`에 `비교급 형용사` 태그가 표시됩니다.
- `more dangerous`처럼 `more`나 `less`로 비교급을 만들 때는 형용사와 함께 묶어 표시합니다.
