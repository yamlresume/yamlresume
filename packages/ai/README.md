# @yamlresume/ai

AI-powered generation, translation, and image import for [YAMLResume](https://yamlresume.dev).

## Installation

```bash
npm install @yamlresume/ai
```

You also need a Vercel AI SDK provider and its API key. For example:

```bash
npm install @ai-sdk/openai
```

## Supported providers

All providers expose an OpenAI-compatible endpoint and are configured through
environment variables.

| Provider                                       | Required env variable | Default model    | Optional overrides                              |
| ---------------------------------------------- | --------------------- | ---------------- | ----------------------------------------------- |
| [DeepSeek](https://www.deepseek.com/)          | `DEEPSEEK_API_KEY`    | `deepseek-flash` | `YAMLRESUME_AI_MODEL`, `YAMLRESUME_AI_BASE_URL` |
| [Kimi](https://www.moonshot.cn/) (Moonshot AI) | `MOONSHOT_API_KEY`    | `kimi-k3.1-pro`  | `YAMLRESUME_AI_MODEL`, `YAMLRESUME_AI_BASE_URL` |
| [Ollama](https://ollama.com/) (local)          | `OLLAMA_HOST`         | `llama3.2`       | `YAMLRESUME_AI_MODEL`, `YAMLRESUME_AI_BASE_URL` |
| [OpenAI](https://openai.com/)                  | `OPENAI_API_KEY`      | `gpt-5.6-luna`    | `YAMLRESUME_AI_MODEL`, `YAMLRESUME_AI_BASE_URL` |

The provider is inferred from the env variables in the order shown above. When
no provider is detected, Kimi is used as the default so that a missing API key
produces a clear configuration error.

## CLI usage

The `yamlresume` CLI uses `@yamlresume/ai` under the hood. Set a provider API
key and run:

```bash
# Generate a new resume
export OPENAI_API_KEY=sk-...
yamlresume ai generate --position "Software Engineer" --language en resume.yml
```

Override the model or endpoint when needed:

```bash
export YAMLRESUME_AI_MODEL=gpt-5.6-luna
export YAMLRESUME_AI_BASE_URL=https://custom.openai.endpoint/v1
yamlresume ai generate --position "Registered Nurse" --language en resume.yml
```

Translate an existing resume to another locale language:

```bash
# Translate a resume from its current locale.language to Simplified Chinese
export OPENAI_API_KEY=sk-...
yamlresume ai translate --to zh-hans resume.en.yml resume.zh-hans.yml
```

Import a resume from an image:

```bash
# Phase 1 supports images only: png, jpg/jpeg, webp, gif
export OPENAI_API_KEY=sk-...
yamlresume ai import screenshot.png resume.yml

# Import ordered pages of one resume; the last path is always the output
yamlresume ai import page-01.png page-02.png page-03.png resume.yml
```

A vision-capable model is required. Use `--model` when the provider default does
not accept image input. PDF and DOCX import are planned for a later phase.

## Generate a resume

```ts
import { generateResume } from "@yamlresume/ai";
import { openai } from "@ai-sdk/openai";

const model = openai("gpt-5.6-luna");

const yaml = await generateResume("Registered Nurse", "en", {
  model,
});
```

## Translate a resume

```ts
import { translateResume } from "@yamlresume/ai";

const sourceYaml = "..."; // existing YAMLResume content
const yaml = await translateResume(sourceYaml, "en", "zh-hans", {
  model,
});
```

## Import a resume from an image

```ts
import { importResume } from "@yamlresume/ai";
import { openai } from "@ai-sdk/openai";
import { readFileSync } from "node:fs";

const model = openai("gpt-5.6-luna");
const data = readFileSync("resume.png");

const yaml = await importResume(
  { attachments: [{ data, mediaType: "image/png" }] },
  {
    model,
    // Optional: override locale detection
    language: "en",
  }
);
```

Pass multiple attachments to treat them as pages of the same resume. The input
is normalized as `{ text?, attachments? }`: text-based sources (plain text,
Markdown, DOCX, PDF text layers) will fill `text`, while images and scanned
documents are sent as `attachments`. Image import currently supports
`image/png`, `image/jpeg`, `image/webp`, and `image/gif`.

## Use Kimi (Moonshot AI)

Kimi exposes an OpenAI-compatible endpoint:

```ts
import { openai } from "@ai-sdk/openai";

const kimi = openai({
  apiKey: process.env.MOONSHOT_API_KEY,
  baseURL: "https://api.moonshot.cn/v1",
});

const yaml = await generateResume("Registered Nurse", "zh-hans", {
  model: kimi("kimi-k3.1-pro"),
});
```

## Validation and retries

Both generation and translation validate the complete YAMLResume schema. Import
uses best-effort validation: it requires valid YAML with the YAMLResume document
shape, but preserves missing fields and value-level schema issues so no source
information is discarded.

Import also normalizes two common model mapping mistakes before validation.
`content.basics.profiles` moves to `content.profiles`; if both profile lists
exist, their entries are merged. Multiline or Markdown-rich project descriptions
move to `projects[].summary`, or append to an existing summary, while short plain
`projects[].description` values remain unchanged.

Run `yamlresume validate resume.yml` after import to identify and correct any
remaining issues. Structural failures are retried up to `maxRetries` times
(default: 2).

```ts
const yaml = await generateResume("Software Engineer", "en", {
  model,
  maxRetries: 3,
});
```
