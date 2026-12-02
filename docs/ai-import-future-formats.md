# `yamlresume ai import`: Multi-Format Support Plan

## Status

Implementation refactor landed (normalized input pipeline, images still the only
supported source). This document describes the plan to add text, DOCX, PDF, and
other formats on top of that pipeline without breaking the public API.

## Current state (after the refactor)

The import pipeline is now split into two layers around a single normalized
hand-off type:

```
source file ──► @yamlresume/node ──► ImportResumeInput ──► @yamlresume/ai ──► YAML
                (format knowledge)     { text?, attachments? }   (transport only)
```

- **`ImportResumeInput`** (`@yamlresume/ai`):
  ```ts
  interface ImportResumeInput {
    text?: string                 // extracted plain text
    attachments?: ImportAttachment[] // binary parts for multimodal models
  }
  interface ImportAttachment {
    data: Uint8Array
    mediaType: ImportMediaType    // currently image/png|jpeg|webp|gif
    filename?: string
  }
  ```
- **`importResume(input, options)`** — if `attachments` are present it builds a
  user message with a text part plus `file` parts; otherwise it sends a plain
  `prompt`. Retries are unchanged (`callLLMWithValidation`).
- **`extractImportInput(path, logger)`** (`@yamlresume/node`) — the single place
  that knows about file formats. Today it only sniffs images and returns
  `{ attachments: [...] }`.
- **`buildImportPrompt({ language, text, attachmentCount })`** — source-aware:
  embeds `text` under a "Source document text" section and switches wording
  between "attached file(s)" and "the source document".
- **`importResumeFile(path, outPath, options)`** — unchanged public signature;
  calls `extractImportInput` then `importResume`.

The key property: **adding a format is a change to `extractImportInput` only.**
The AI layer, the CLI, and the `importResumeFile` signature stay untouched.

## Goals

- Import from plain text, Markdown, DOCX, and text-layer PDFs (and scanned PDFs
  as a fallback).
- Keep `@yamlresume/ai` free of heavy/native dependencies and browser-safe
  (so the Playground can reuse it).
- Keep `importResumeFile` and the CLI surface stable.
- Fail loudly and cheaply on unsupported/corrupt/oversized inputs.
- Preserve facts exactly; never invent content.

## Non-goals

- Structured formats that already have deterministic converters (JSON Resume →
  use `json2yamlresume`; RenderCV → `rendercv2yamlresume`). LLM extraction would
  be strictly worse than a deterministic transform.
- OCR of images to text ourselves — images go to a vision model as-is.

## Per-format extraction plan

All dispatch lives in `extractImportInput` in `packages/node/src/import.ts`,
keyed by file extension (with magic-byte sanity checks where cheap).

| Format | Extensions | Extract to | Dependency | Notes |
| ------ | ---------- | ---------- | ---------- | ----- |
| Text | `.txt` | `text` | none | read UTF-8 |
| Markdown | `.md`, `.markdown` | `text` | none | strip code fences, needs no rendering |
| DOCX | `.docx` | `text` | `mammoth` (lazy) | raw text extraction |
| PDF (digital) | `.pdf` | `text` | `pdfjs-dist` (lazy) | per-page text layer |
| PDF (scanned) | `.pdf` | `attachments` | none extra | fallback: file part `application/pdf` |
| Images | `.png/.jpg/.jpeg/.webp/.gif` | `attachments` | none | today's behavior |
| HTML | `.html` | `text` (later) | `node-html-parser` or similar | strip tags |
| RTF | `.rtf` | `text` (later) | parser | low priority |
| ODT | `.odt` | `text` (later) | unzip + XML | low priority |

### PDF strategy (recommended: text-layer first, attachment fallback)

1. Try to extract the text layer with `pdfjs-dist`.
2. If the cleaned text is long enough (e.g. ≥ 16 chars/page average), send
   `text`. This works with **any** text model.
3. If the text layer is empty/short (scanned PDF), fall back to sending the raw
   bytes as an `application/pdf` attachment, which requires a PDF-capable
   (vision) model.

Rationale: text-layer-first keeps the common case working on cheap text models
and is far more token-efficient; the attachment fallback preserves fidelity for
scans. Sending every PDF as an attachment would demand a vision model for all
PDF imports.

### Text cleaning heuristics (share across text-ish formats)

Before sending `text`, normalize:
- CRLF → LF;
- strip a wrapping Markdown code fence;
- rejoin words hyphenated across line breaks (`foo-\nbar` → `foobar`);
- trim trailing whitespace per line;
- collapse 3+ blank lines to a single blank line;
- `.trim()`.

This mirrors the abandoned `feat/ai-import` branch's `cleanExtractedText`.

## Dependency strategy

- Add `mammoth` and `pdfjs-dist` to `@yamlresume/node` (not `@yamlresume/ai`).
- Load them with dynamic `await import(...)` **inside** the DOCX/PDF branches
  only, so image and text imports pay no startup or bundle cost, and so the
  packages stay tree-shakeable.
- Alternative considered: optional peer dependencies with an "install X" error.
  Rejected for the CLI (Docker image and global installs should just work);
  keep it simple with regular deps + lazy import.

## Prompt strategy changes

The prompt is already source-aware. When adding text formats:

- Keep one shared body; only the source framing changes (`text` vs `attached
  file(s)` vs both).
- For a pure text source, embed it under the existing `Source document text`
  section and instruct the model not to treat Markdown formatting as content.
- When both `text` and `attachments` are present (e.g. a PDF with a partial text
  layer plus its scan), state that the attachment is authoritative for layout
  and the text is a transcription aid.
- Keep the existing schema-derived rules (education required but may be `[]`,
  best-effort document-shape validation, strict field issues preserved for
  later validation, skills optional, comments dropped).

## Error and guard handling

Reuse and extend the FILE-category error codes added in the refactor:

- `UNSUPPORTED_IMPORT_INPUT` (FILE `0x06`) — unknown/unsupported extension or
  bytes; message lists supported formats.
- `IMPORT_INPUT_TOO_LARGE` (FILE `0x07`) — enforce `MAX_IMPORT_ATTACHMENT_BYTES`
  (20 MiB) on every binary attachment.
- Consider adding:
  - `IMPORT_EXTRACT_FAILED` — corrupt DOCX/PDF that fails to parse.
  - `IMPORT_TEXT_TOO_LONG` — extracted text exceeds a safe budget (see below),
    with guidance instead of silent truncation.

Guards:
- Do **not** silently truncate a resume. If extracted text exceeds the model
  budget, fail with a clear error suggesting `--model` with a larger context or
  splitting the document.
- Validate magic bytes for binary formats where cheap (PDF `%PDF`, DOCX is a ZIP
  `PK\x03\x04`).

## Public API impact

- `importResumeFile(inputPath, outputPath, options)` — **unchanged**.
- `importResume(input, options)` — already normalized; no further change needed
  to add formats.
- `extractImportInput(path, logger)` — grows a format table; signature stable.
- New exported constants may be added (`SUPPORTED_IMPORT_FORMATS` expands from
  images to include `txt, md, docx, pdf`).
- CLI: update `--help` note; `--model` guidance for scanned PDFs (vision model).

## Testing strategy

- Unit-test `extractImportInput` per format with small fixtures:
  - `.txt`/`.md` → `text` equals input (after cleaning).
  - `.docx` → `text` non-empty; mock `mammoth` for determinism.
  - `.pdf` (text layer) → `text`; `.pdf` (scanned) → `attachments`.
  - Oversized → `IMPORT_INPUT_TOO_LARGE`; corrupt → extraction error.
- Keep `@yamlresume/ai` tests format-agnostic (already cover `text`,
  `attachments`, and both).
- Add an offline extraction check (no API key) mirroring the abandoned branch's
  `extract-check.ts`, and an end-to-end smoke harness for each format.
- Maintain 100% coverage per package (repo gate).

## Rollout phases

1. **Phase 1 (done):** normalized input pipeline; images only. No behavior
   change for the CLI.
2. **Phase 2:** text formats (`.txt`, `.md`) — smallest change, no new deps.
3. **Phase 3:** `.docx` via `mammoth` (lazy).
4. **Phase 4:** `.pdf` via `pdfjs-dist` text layer + scanned-PDF attachment
   fallback.
5. **Phase 5 (optional):** `.html`, `.rtf`, `.odt`.

Each phase is additive: only `extractImportInput` and its tests change, plus doc
and `SUPPORTED_IMPORT_FORMATS` updates.

## Open decisions

1. **PDF default:** text-layer-first with attachment fallback (recommended) vs.
   always send as a `file` part (lighter, but requires a PDF-capable model).
2. **Heavy deps:** regular deps + lazy `import()` (recommended) vs. optional
   peer deps with an install hint.
3. **Text budget handling:** hard error (`IMPORT_TEXT_TOO_LONG`, recommended) vs.
   chunk-and-merge (more complex, risk of duplicated/dropped facts).
4. **HTML/RTF/ODT:** worth the maintenance, or defer until demand appears?
