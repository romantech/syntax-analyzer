# Sentence Constituents

[한국어](syntax-tags.md) · [English](syntax-tags.en.md) · [简体中文](syntax-tags.zh-Hans.md) · [日本語](syntax-tags.ja.md)

AI analysis and the syntax editor use the following tags to show how English sentences are structured.

## Tag display

- **Tag descriptions:** Show what each tag means in the tag picker and in the sentence.
- **Abbreviations:** Show shortened tag names and include the full names in the descriptions.
- **Detailed tags:** Use the arrow next to a tag to expand or collapse its nested tags, or select **Expand all tags** to show every nested tag in the sentence.

## Tag list

The table shows each tag’s base type corresponding to the editor tag groups (`General` → `token`, `Phrases` → `phrase`, `Clauses` → `clause`). When a tag with the base type `token`, such as a subject, spans multiple words, the analysis shows its type as `token-group`.

| Label                 | Abbreviation | Type     | Description                                                                                      |
| :-------------------- | :----------- | :------- | :----------------------------------------------------------------------------------------------- |
| Subject               | `s`          | `token`  | A word or phrase that tells who or what the sentence is about                                    |
| Verb                  | `v`          | `token`  | A word that expresses an action or a state in a sentence                                         |
| Modal verb            | `mod`        | `token`  | A verb used with another verb to express possibility, obligation, inference, or similar meanings |
| Object                | `o`          | `token`  | A word or phrase affected by the action or state expressed by the verb                           |
| Indirect object       | `i.o.`       | `token`  | A word or phrase that indicates the recipient or beneficiary of an action                        |
| Direct object         | `d.o.`       | `token`  | A word or phrase directly affected by the action of a verb                                       |
| Prepositional object  | `prp.o.`     | `token`  | A word or phrase that follows a preposition and serves as its object                             |
| Complement            | `c`          | `token`  | A word or phrase that describes or completes the meaning of the subject or object                |
| Object complement     | `o.c.`       | `token`  | A word or phrase that describes or completes the meaning of the object                           |
| Subject complement    | `s.c.`       | `token`  | A constituent that identifies or describes the subject                                           |
| Adverbial             | `advl`       | `token`  | A constituent that adds information such as time, place, manner, or reason to a clause           |
| Locative complement   | `loc.c.`     | `token`  | A constituent that supplies a place or direction required by the verb                            |
| Perfect auxiliary     | `perf.aux`   | `token`  | `have` used with a past participle to form the perfect                                           |
| Progressive auxiliary | `prog.aux`   | `token`  | `be` used with a present participle to form the progressive                                      |
| Passive auxiliary     | `pass.aux`   | `token`  | `be` used with a past participle to form the passive                                             |
| Do-support auxiliary  | `do.aux`     | `token`  | `do` used to form questions, negation, or emphasis                                               |
| To-infinitive         | `to-inf`     | `token`  | `to` followed by the base form of a verb                                                         |
| Gerund                | `g`          | `token`  | The `-ing` form of a verb used as a noun                                                         |
| Participle            | `pt`         | `token`  | The present or past participle form of a verb                                                    |
| Past participle       | `p.p.`       | `token`  | A verb form used in constructions such as the perfect and the passive                            |
| Conjunction           | `conj`       | `token`  | A word that connects words, phrases, or clauses                                                  |
| Adverb                | `adv`        | `token`  | A word that modifies a verb, adjective, or adverb                                                |
| Comparative adjective | `comp.adj`   | `token`  | An adjective form that compares a quality or degree                                              |
| Adjective             | `adj`        | `token`  | A word that describes a quality or state                                                         |
| Preposition           | `prep`       | `token`  | A word that relates its object to another part of the sentence                                   |
| Interrogative pronoun | `int.pron`   | `token`  | A pronoun used to ask about a person or thing in a direct or indirect question                   |
| Relative pronoun      | `rel.pron`   | `token`  | A pronoun that refers to an antecedent and plays a role in a relative clause                     |
| Determiner            | `det`        | `token`  | A word, such as an article, that helps identify what a noun refers to                            |
| Participle phrase     | `pt.phr`     | `phrase` | A phrase made up of a participle and its related elements                                        |
| Prepositional phrase  | `prp.phr`    | `phrase` | A phrase consisting of a preposition and its object                                              |
| Noun phrase           | `n.phr`      | `phrase` | A phrase consisting of a noun and its modifiers                                                  |
| Adverbial phrase      | `adv.phr`    | `phrase` | A phrase that functions as an adverb in a sentence                                               |
| Verb phrase           | `v.phr`      | `phrase` | A phrase that functions as a verb in a sentence                                                  |
| Adjectival phrase     | `adj.phr`    | `phrase` | A phrase that functions as an adjective in a sentence                                            |
| Gerund phrase         | `g.phr`      | `phrase` | A phrase consisting of a gerund and related words                                                |
| Infinitive phrase     | `inf.phr`    | `phrase` | A phrase consisting of a to-infinitive and its related elements                                  |
| Coordinating clause   | `co.cl`      | `clause` | One of two or more clauses of equal grammatical status                                           |
| Parallel clause       | `p.cl`       | `clause` | One of two or more clauses with the same grammatical structure                                   |
| Noun clause           | `n.cl`       | `clause` | A clause that functions as a noun in a sentence                                                  |
| Adjectival clause     | `adj.cl`     | `clause` | A clause that functions as an adjective in a sentence                                            |
| Adverbial clause      | `adv.cl`     | `clause` | A clause that functions as an adverb in a sentence                                               |
| Inserted clause       | `i.cl`       | `clause` | A clause inserted into another clause                                                            |
| Relative clause       | `rel.cl`     | `clause` | A clause that adds information about an element in the main clause                               |
| Dependent clause      | `dep.cl`     | `clause` | A clause that depends on another clause to form a complete sentence                              |
| Independent clause    | `ind.cl`     | `clause` | A clause that expresses a complete thought on its own                                            |

## AI analysis examples

### Prepositional phrases

In the default view, a clause-level prepositional phrase with no separate role tag appears as a `Prepositional phrase`. In `said to staff`, expand `to staff` to see the `Prepositional object` tag on `staff`.

### `-ing` after prepositions and conjunctions

Both `after locking the door` and `when locking the door` take the `Adverbial` tag because they tell us when an action happens. Their structures differ.

- `after locking the door` is a `Prepositional phrase`. The gerund phrase `locking the door` is the object of the preposition `after`. The same pattern applies to gerund phrases after `before` and `without`.
- `when locking the door` is a reduced `Adverbial clause` with the subject and a form of _be_ omitted. `when` is a conjunction and `locking` is a present participle. The same pattern applies to participle phrases after `while`.

### Conjunctions introducing noun clauses

In `She said that he left.`, `that` introduces the noun clause `that he left`. The default view labels `that` as a `Conjunction`.

### Relative pronouns

In `Leo has noticed a sign that points to the station.`, select **Expand all tags** to see both `Subject` and `Relative pronoun` on `that`. The `Prepositional phrase` `to the station` identifies what the sign points to. It carries no additional place adverbial or locative complement tag. In `a sign that Leo noticed`, `Leo` is the subject and `that` takes both `Object` and `Relative pronoun`.

### Subjects and noun phrases

In `The volunteers will pack lunches together tomorrow.`, the entire phrase `The volunteers` is the subject. Expand the subject tag to see `Noun phrase` on `The volunteers` and `Determiner` on `The`.

### Subjects and objects across consecutive sentences

> Money played a part in their decision to get divorced. It had an influence on their decision to split up.

- `Money` and `It` are single-word subjects, so each receives only the `Subject` tag without `Noun phrase`.
- In the idiom `play a part in`, `a part` is the `Object`, and `in their decision to get divorced` is a separate `Prepositional phrase`.
- In `influence on`, the `on` phrase specifies what is influenced, so it stays inside the noun phrase and `an influence on their decision to split up` is tagged as a single `Object`.
- `get divorced` is treated as a change of state, so `divorced` takes `Adjective` and `Subject complement`. In a clear event passive such as `get arrested by police`, `arrested` takes `Verb` and `Past participle`.
- `to split up` is an `Infinitive phrase`. The phrasal verb `split up` is grouped as a single `Verb`, without a separate tag on `up`.

### Verb phrases and subject complements

In `Because the trail was steep, Maya chose the slower route.`, `was` is the verb and `steep` is the subject complement describing `the trail`. The two words `was steep` share a `Verb phrase` tag.

### Auxiliary verbs and the perfect

- In `She has been studying.`, the `Perfect auxiliary` tag on `has` and the `Progressive auxiliary` tag on `been` remain visible even when the verb tag is collapsed.
- In `A fresh scent has lingered in the kitchen since breakfast.`, the `Verb` tag covers `has lingered`. Select **Expand all tags** to see `Perfect auxiliary` on `has` and both `Verb` and `Past participle` on `lingered`. The present-tense auxiliary `has` and the past participle `lingered` form the present perfect.
- In `A fresh scent lingered.`, `lingered` is in the simple past, so it has only the `Verb` tag.

### Comparative adjectives

- In `Maya chose the slower route.`, select **Expand all tags** to see both `Noun phrase` and `Object` on `the slower route` and `Comparative adjective` on `slower`.
- When `more` or `less` forms the comparative, the tag covers both words, as in `more dangerous`.
