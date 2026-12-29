# Syntax Analyzer

Below are the API specifications for the [Syntax Analyzer](https://github.com/romantech/syntax-analyzer) project, offering features such as syntax analysis and random sentence generation.

### Check process health and Redis readiness

| Endpoint      | Response                                                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health` | HTTP 200 while the API process is serving HTTP                                                                                                                                                  |
| `GET /ready`  | HTTP 200 with `{"status":"OK"}` when Redis answers `PING` within one second, or HTTP 503 with `{"status":"UNAVAILABLE"}` when Redis is disconnected, the command fails, or the deadline expires |

Readiness responses are served with `Cache-Control: no-store`.

### List editor samples

`GET /editor/samples` is a public read-only endpoint. HTTP 200 returns [`TAnalysis` objects](#analysis-response-format) in display order, with ties broken by ID. Each sample has `source: "sample"` and a stable ID. An empty catalog returns `[]`. If the catalog is unavailable or contains an invalid sample, the endpoint returns HTTP 503 with `{"status":"error","message":"Editor samples are unavailable."}`. Responses use `Cache-Control: no-store`.

The list and detail endpoints each allow 60 requests per minute per client IP per API instance, grouping IPv6 clients by /56. Requests over the limit return HTTP 429 with `Retry-After`.

### Read a sample explanation

`GET /editor/sample-explanation?id=06Y2m64EK_Ti554mgq8An&language=ko` reads a single reviewed entry. It is public, uses `Cache-Control: no-store` and never invokes a model or consumes analyzer quota. The list omits explanation bodies.

- HTTP 200 returns `{ id, sentence, language, explanation }`. The token array matches the current sample. The nested [explanation](#explain-a-sentence) has the same format and token validation as the generated result. Check the ID, language and exact tokens against the open editor before displaying it.
- HTTP 400 indicates an invalid 21-character sample ID or an unsupported language. Supported languages are `ko`, `en`, `ja` and `zh-Hans`.
- HTTP 404 indicates a missing sample, missing explanation or a mismatch between the stored entry and the requested sample or language.
- HTTP 503 indicates a Redis read failure, malformed data or invalid explanation indices.

### Configure analyzer models

[Register the model IDs](../../docs/api-integration.md#기능별-모델-id) in the Redis hash `analyzer:model` under `analysis`, `random_sentence` and `explanation`. Each generation request reads its model ID and prompts in parallel. Retries use the same model. A missing or invalid model ID returns HTTP 500 and refunds the reservation without calling the model.

### Analyze Sentence Syntax

Analyzes the syntax of a tokenized English sentence.

#### Endpoint

```
POST /analyzer
```

#### Request Body

| Field      | Type            | Options                            | Required | Description                            | Constraints                                                 |
| ---------- | --------------- | ---------------------------------- | -------- | -------------------------------------- | ----------------------------------------------------------- |
| `model`    | `string`        | `primary`, `primary-ft`, `fast-ft` | Yes      | Compatibility key for existing clients | One of: `primary`, `primary-ft`, `fast-ft`                  |
| `sentence` | `Array<string>` | N/A                                | Yes      | Tokens for analysis                    | 2–48 tokens, each a non-blank string of up to 80 characters |

> Example Request

```json
{
  "model": "fast-ft",
  "sentence": ["Some", "birds", "fly"]
}
```

#### Quota Consumption

Each successful analysis uses one credit. All accepted request keys use the configured syntax analysis model. See [quota behavior](#shared-quota-behavior) for reservation and refund rules.

#### Response

HTTP 200 returns a [`TAnalysis` object](#analysis-response-format) with `source: "user"`, a UUID, and at least one tag.

```json
{
  "id": "321aef9a-af3b-4457-85a8-6616a372b6e0",
  "source": "user",
  "createdAt": "2026-11-26T10:00:00.000Z",
  "isAnalyzedByGPT": true,
  "sentence": ["Some", "birds", "fly"],
  "rootSegment": {
    "id": 1000000000,
    "begin": 0,
    "end": 3,
    "constituents": [],
    "children": [
      {
        "id": 1000000001,
        "begin": 0,
        "end": 2,
        "constituents": [
          {
            "id": 1000000002,
            "elementId": 1,
            "label": "subject",
            "abbreviation": "s",
            "type": "token-group"
          }
        ],
        "children": []
      },
      {
        "id": 1000000003,
        "begin": 2,
        "end": 3,
        "constituents": [
          {
            "id": 1000000004,
            "elementId": 2,
            "label": "verb",
            "abbreviation": "v",
            "type": "token"
          }
        ],
        "children": []
      }
    ]
  }
}
```

If the model fails to produce a valid analysis, the API can return HTTP 502 with `{"status":"error","message":"Invalid sentence analysis."}` and refunds eligible quota reservations. See [request errors](#request-errors) for input validation.

### Generate random sentences

This endpoint generates random sentences, optionally constrained by sentence count, character limit, and topics.

#### Endpoint

```
GET /analyzer/random-sentences
```

`HEAD /analyzer/random-sentences` returns an empty `200 OK` response without calling the model or reserving quota.

#### Request Parameters

| Field        | Type            | Required | Default | Description                    | Constraints                                                    |
| ------------ | --------------- | -------- | ------- | ------------------------------ | -------------------------------------------------------------- |
| `sent_count` | `integer`       | No       | `3`     | Quantity of sentences          | 1–5                                                            |
| `max_chars`  | `integer`       | No       | `80`    | Character limit per sentence   | 10–80                                                          |
| `topics`     | `Array<string>` | No       | `[]`    | Topics to include in sentences | Up to 3 topics, each a non-blank string of up to 20 characters |

Omit a parameter to use its default. Supply `sent_count` and `max_chars` once each. Use `topics=sports&topics=travel` or `topics[]=sports&topics[]=travel` for multiple topics.

#### Response

The response contains exactly `sent_count` non-blank strings. The `max_chars` limit applies to each returned string, including any leading or trailing whitespace.

See [request errors](#request-errors) for query validation.

<details><summary>200 OK</summary>
<br />

```json
[
  "Apples are a popular fruit that come in many different varieties.",
  "Apple trees are typically grown in orchards for commercial production.",
  "Apple cider is a refreshing beverage made from pressed apples."
]
```
</details>

<details><summary>502 Bad Gateway</summary>
<br />

If the model returns invalid sentence data, the API refunds eligible quota reservations and returns the following response.

```json
{
  "status": "error",
  "message": "Invalid generated sentences."
}
```
</details>

### Analysis response format

Editor samples and generated analyses use [`TAnalysis`](../web/src/features/syntax-editor/types/analysis.ts). [Constituent types](../web/src/features/syntax-editor/types/constituent.ts) include `token-group` for multi-word spans of token tags.

Segment ranges use zero-based token indices with an exclusive end. Each child range must fit inside its parent. Sibling ranges must be disjoint at every depth, so adjacent ranges such as `[0, 2)` and `[2, 3)` are valid.

### Request errors

Invalid JSON returns HTTP 400 with `{"status":"error","message":"Invalid request body."}`. Bodies over 100 KiB return HTTP 413 with `{"status":"error","message":"Request body too large."}`.

Field validation returns HTTP 400 with an `errors` array. The `location` is `body` for analysis and `query` for random sentence generation.

```json
{
  "errors": [
    {
      "type": "field",
      "value": ["Some", 42, "fly"],
      "msg": "Each token must be a non-blank string of up to 80 characters.",
      "path": "sentence",
      "location": "body"
    }
  ]
}
```

### Explain a sentence

`POST /analyzer/explanation` accepts the same tokenized `sentence` as syntax analysis and a required `language` of `ko`, `en`, `ja` or `zh-Hans`. The server reads `analyzer:prompt` field `explanation` on every request. [Register the prompt](../../docs/api-integration.md#번역과-해설-api-배포) before deployment. A missing or blank prompt returns HTTP 500 and refunds the reservation. English requests get a plain English paraphrase.

```json
{ "sentence": ["Birds", "fly", "."], "language": "ko" }
```

HTTP 200 returns one translation and three lists. Each entry contains `term`, `partOfSpeech`, `meaning`, `detail`, `example` and `indices`. Indices are zero-based and sorted in ascending order. Nonadjacent tokens can belong to one expression. Each word has one index, a part of speech and an `ipa` string. Only words include `ipa`. It gives the General American pronunciation of `term` in context, including slashes and stress marks (e.g. `"/prəˈpoʊz/"` for `propose` even when the token is `proposed`). Examples and non-word parts of speech may be null.

```json
{
  "translation": "새들은 난다.",
  "words": [],
  "expressions": [],
  "grammar": []
}
```

The response contains 0–5 words, 0–3 expressions and 0–2 grammar notes. All three arrays may be empty when the translation is sufficient. The initial prompt favors CEFR B1 and above, including familiar words with less familiar meanings. Invalid output returns HTTP 502 and refunds the reservation. Each successful request uses one explanation credit.

### Shared quota behavior

- The analyzer endpoints accept `X-Analyzer-Browser: 1`. When cookie signing is configured, the API uses an existing signed anonymous browser cookie or issues a new one. The cookie lasts 30 days and identifies the same browser across networks. In production it uses `Secure`, `HttpOnly`, and `SameSite=Lax`.
- For requests without browser identification, the per-client balance is keyed by IP. The separate IP cap is shared by browser and legacy requests.

| Operation                  | Shared | Standard | With statistics consent | IP cap (standard / consent) |
| -------------------------- | -----: | -------: | ----------------------: | --------------------------: |
| Syntax analysis            |    100 |       10 |                      20 |                     20 / 20 |
| Random sentence generation |    100 |       20 |                      30 |                     20 / 30 |
| Sentence explanation       |    100 |       10 |                      20 |                     20 / 20 |

- With explicit usage statistics consent, send `X-Analyzer-Statistics: 1` alongside `X-Analyzer-Browser: 1` on all analyzer requests. The first remaining-counts lookup issues a signed HttpOnly grant bound to the browser cookie. Repeat the lookup once to present both cookies. Missing or mismatched cookies and legacy clients get standard limits.
- On withdrawal, omit the statistics header. Standard limits apply immediately and the API expires the grant on the next browser request. Changing preferences preserves usage and expiration. The same IP balance covers both tiers, with the last ten generation credits available only with consent.
- After validation, each analysis, explanation or generation request reserves one credit from each of the three quotas, including when a request generates multiple sentences.
- If any quota has insufficient credits, the API returns HTTP 400 with `{"status":"error","message":"No remaining request count available."}`.
- An invalid stored quota balance can cause HTTP 500 with `{"status":"error","message":"Invalid stored analyzer quota."}`.
- All shared balances reset at the first balance lookup or reservation on a new date in Korea Standard Time.
- Per-client and IP quotas expire 24 hours after initialization. Refunds for failed requests apply only to quota periods that are still active.
- Analysis, explanation and generation requests have a 45-second deadline. At the deadline the API returns HTTP 504 with `{"status":"error","message":"Analyzer request timed out."}`. A refund may take effect after the response.

### Check remaining counts

For each operation, this endpoint returns the lowest balance across the shared quota, the per-client quota, and the IP cap, with in-flight reservations already deducted.

#### Endpoint

```
GET /analyzer/remaining-counts
```

#### Response

<details><summary>200 OK</summary>
<br />

```json
{
  "analysis": 10,
  "explanation": 10,
  "random_sentence": 20
}
```

- `analysis` : Remaining count for syntax analysis
- `explanation` counts remaining sentence explanations.
- `random_sentence` : Remaining count for random sentence generation
- For browsers without a verified grant, the optional `sharingAvailable` array lists only exhausted features that would have credits after opting in, e.g. `["analysis", "random_sentence"]`. The API accounts for the IP and shared caps and previously used extra credits. Omit the offer if the field is absent.
- With a verified statistics grant, the response also includes `"limits": {"analysis": 20, "random_sentence": 30, "explanation": 20}`. These are browser limits. Remaining counts can be lower because of the IP or shared cap.
</details>

<details><summary>400 Bad Request</summary>
<br />

The server could not identify the client IP address.

```json
{
  "status": "error",
  "message": "Client IP address not found or unidentifiable."
}
```
</details>
