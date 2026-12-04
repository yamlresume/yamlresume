# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## [0.20.0](https://github.com/yamlresume/yamlresume/compare/v0.18.2...v0.20.0) (2026-12-04)

### Features

* **ai:** add image-based resume import with a format-agnostic pipeline ([1d07223](https://github.com/yamlresume/yamlresume/commit/1d07223fe99c50db60d621691d28238176304d6e))
* **ai:** import multi-page resumes from ordered images ([af593f7](https://github.com/yamlresume/yamlresume/commit/af593f72fa08ddccd0961e5e8195f21f345ec621))
* **rendercv2yamlresume:** convert RenderCV documents to YAMLResume ([dbd4f80](https://github.com/yamlresume/yamlresume/commit/dbd4f80d359d49ffda52e4f8dd746fe465c1e1cc))
* **samples:** add 10 new resume samples ([1a5433e](https://github.com/yamlresume/yamlresume/commit/1a5433e8439326409662f05023ad7c76c912acf9))

### Bug Fixes

* **cli:** validate retry counts strictly ([7ac4982](https://github.com/yamlresume/yamlresume/commit/7ac49823b4ae2131a111e821ef56a86bb50d79a0))

## [0.19.0](https://github.com/yamlresume/yamlresume/compare/v0.18.2...v0.19.0) (2026-12-04)

### Features

* **ai:** add image-based resume import with a format-agnostic pipeline ([1d07223](https://github.com/yamlresume/yamlresume/commit/1d07223fe99c50db60d621691d28238176304d6e))
* **ai:** import multi-page resumes from ordered images ([af593f7](https://github.com/yamlresume/yamlresume/commit/af593f72fa08ddccd0961e5e8195f21f345ec621))
* **rendercv2yamlresume:** convert RenderCV documents to YAMLResume ([dbd4f80](https://github.com/yamlresume/yamlresume/commit/dbd4f80d359d49ffda52e4f8dd746fe465c1e1cc))
* **samples:** add 10 new resume samples ([1a5433e](https://github.com/yamlresume/yamlresume/commit/1a5433e8439326409662f05023ad7c76c912acf9))

### Bug Fixes

* **cli:** validate retry counts strictly ([7ac4982](https://github.com/yamlresume/yamlresume/commit/7ac49823b4ae2131a111e821ef56a86bb50d79a0))

## [0.18.2](https://github.com/yamlresume/yamlresume/compare/v0.18.1...v0.18.2) (2026-12-01)

### Features

* **cli:** add --engine option to build and dev commands ([e7f32cf](https://github.com/yamlresume/yamlresume/commit/e7f32cf66bc3b6548bf28ebc0f69d1ff7e073922)), closes [#285](https://github.com/yamlresume/yamlresume/issues/285)

### Bug Fixes

* **cli:** forward --timeout from the dev command ([617ea6f](https://github.com/yamlresume/yamlresume/commit/617ea6f649218b4b2ba834d88883eb1c530b2d53))
* **cli:** keep going when a layout fails ([c2f2e72](https://github.com/yamlresume/yamlresume/commit/c2f2e7246d9be519fdfeb764b03a55f694760560))
* **core:** escape URLs in \url and \href output ([54a21b4](https://github.com/yamlresume/yamlresume/commit/54a21b487eb5194fae61af2736ca28ce74b700a2)), closes [#286](https://github.com/yamlresume/yamlresume/issues/286)

## [0.18.1](https://github.com/yamlresume/yamlresume/compare/v0.18.0...v0.18.1) (2026-11-17)

### Features

* **playground:** add typst syntax highlighting ([cbae4d1](https://github.com/yamlresume/yamlresume/commit/cbae4d185e7c050ef01a5592d8110ee986671ec9))

### Bug Fixes

* **cli:** update stale release banner for v0.18 ([a5cd0bc](https://github.com/yamlresume/yamlresume/commit/a5cd0bc229ddcdc0df7af4787b6b40da8cc68c4b))
* **typst:** keep keyword lines from colliding with long labels ([fcd5878](https://github.com/yamlresume/yamlresume/commit/fcd587879557372a27b572242244ae22c708b973))

## [0.18.0](https://github.com/yamlresume/yamlresume/compare/v0.17.0...v0.18.0) (2026-11-10)

### ⚠ BREAKING CHANGES

* **core,cli,playground:** consumers importing the old renderer class names must
  switch to the engine-suffixed names.

### Features

* **agents:** add engine-e2e skill ([8048c28](https://github.com/yamlresume/yamlresume/commit/8048c288b5104f834f4add8f4e70fa6c0fe83c8c))
* **core,cli,playground:** add typst engine with jake template port ([2a188d4](https://github.com/yamlresume/yamlresume/commit/2a188d42291fd0f70373d2b99d362f55e208e2cb))
* **core:** add Italian locale ([cd01db3](https://github.com/yamlresume/yamlresume/commit/cd01db3878535c854af9edb2d6fb7c0d167f6f5e))
* **core:** include typst in default resume layouts ([a8723ca](https://github.com/yamlresume/yamlresume/commit/a8723caa73024a50bf03720299f412977d6134cf))
* **core:** support typography.links.underline in html and docx ([61c9162](https://github.com/yamlresume/yamlresume/commit/61c91620014009520ec9cc5c5c0c060316577118))
* **core:** use escape-typst package ([1386073](https://github.com/yamlresume/yamlresume/commit/1386073937486e7ddc1e646f3de3b46fff8e62fa))
* **docker:** bump the base image from v2.1.0 to v2.2.0 ([342ac87](https://github.com/yamlresume/yamlresume/commit/342ac87e8e1c5b780b591956feab6e299eae055b))
* **latex:** skip descenders in link underlines ([a1acf79](https://github.com/yamlresume/yamlresume/commit/a1acf79b565cb54c2589abf0f5b3ab974d6e0f8d))
* **node:** enforce minimum typst version ([41e6c5e](https://github.com/yamlresume/yamlresume/commit/41e6c5e5ec820042e9d297234e6afa87c6c16912))
* **samples:** add 5 new resume samples ([00fed95](https://github.com/yamlresume/yamlresume/commit/00fed9537c18f992799649a829c61f2103d2e303))
* **samples:** add five new resume samples ([b6e056b](https://github.com/yamlresume/yamlresume/commit/b6e056bfc37894c79c98ac1d2f701cdc75542999))
* **samples:** localized 10 existing samples to italian ([f9104aa](https://github.com/yamlresume/yamlresume/commit/f9104aa1c63ffd527a9fd3428af72584761c1bd9))
* **skills:** add new-samples workflow ([f4dd54f](https://github.com/yamlresume/yamlresume/commit/f4dd54fb5922d0aaa24b1d67d16d739bc1f41a08))

### Bug Fixes

* **ai:** upgrade default model IDs ([a62b3d2](https://github.com/yamlresume/yamlresume/commit/a62b3d20b5987824f4b5d21b73f7bacf6741d700))
* **ai:** use chat completions for openai-compatible providers ([a5957d9](https://github.com/yamlresume/yamlresume/commit/a5957d9a60f6cf2d591d3ebd156fa8e69a026802))
* **core:** collapse extra blank lines in typst preamble ([9894a5d](https://github.com/yamlresume/yamlresume/commit/9894a5d94a74b92c91a7fb7170414b1688348dff))
* **core:** escape section aliases before rendering ([4f3ebdb](https://github.com/yamlresume/yamlresume/commit/4f3ebdbb98364f0bc5d46e000ba4f2a67289957a))
* **core:** honor typography.links.underline in latex and typst ([10abebb](https://github.com/yamlresume/yamlresume/commit/10abebba94dd852169f965383f96924643f2bea9)), references [#show](https://github.com/yamlresume/yamlresume/issues/show)
* **core:** inject layout comments for typst ([5f793c5](https://github.com/yamlresume/yamlresume/commit/5f793c5c4fb58ed1ab94704b3c2074ebc617842d))
* **core:** resolve Noto CJK fonts per locale language in LaTeX output ([d5bdf71](https://github.com/yamlresume/yamlresume/commit/d5bdf71a0d2914dcbcea5915749a33fb7220c07b))
* **jake:** unify url and date slots across sections ([230b7c5](https://github.com/yamlresume/yamlresume/commit/230b7c53eeded0fcc25434250464cececebe9889))
* **latex:** draw link underline behind text ([ba4c42f](https://github.com/yamlresume/yamlresume/commit/ba4c42f57a518a39a174a059412eb4119dba8488))
* **latex:** use fixed-baseline link underlines ([6bf7eff](https://github.com/yamlresume/yamlresume/commit/6bf7eff4b763d27d8ee10777110c21e0f2569efc))
* **node:** avoid latex/typst pdf output collisions ([c3daa99](https://github.com/yamlresume/yamlresume/commit/c3daa995d1c9a8e28d02eaf8cd6ee830f9359eba))
* **node:** verify compiled pdfs and surface warnings ([2bbd789](https://github.com/yamlresume/yamlresume/commit/2bbd789626e778aecd864c858ec2eba61d234ac7))
* **playground:** use brand marks for engine tabs ([f767d40](https://github.com/yamlresume/yamlresume/commit/f767d403eb2b61a68f119f85474d5a9741a21f7a))
* **typst:** always render homepage url in header ([0963ee5](https://github.com/yamlresume/yamlresume/commit/0963ee57b046145cfdd7eb83c9c2f06da715f818))
* **typst:** keep CJK emphasis Latin text upright ([9406b8f](https://github.com/yamlresume/yamlresume/commit/9406b8f91f607f75918d77cd1d81b7029d3d8317))
* **typst:** match latex fixed-baseline link underlines ([d743977](https://github.com/yamlresume/yamlresume/commit/d7439778f41116b0ec25a4046059cb6d346a97c0))
* **typst:** match latex link underline spacing ([aab6108](https://github.com/yamlresume/yamlresume/commit/aab610884ddd3e425ce05641a51f06f62e889139))
* **typst:** quiet optional CJK font warnings ([2cfe873](https://github.com/yamlresume/yamlresume/commit/2cfe8733d14f1dffdc2f730936016967f585d60c))
* **typst:** scale header and heading sizes with font size ([88acd0b](https://github.com/yamlresume/yamlresume/commit/88acd0be32149415450f1d5684c8f525fe25d07b))
* **typst:** use accent-color variable consistently ([49f3177](https://github.com/yamlresume/yamlresume/commit/49f31770eba13d68fa0205bca95e3ef1ddad8de6))

## [0.17.0](https://github.com/yamlresume/yamlresume/compare/v0.16.2...v0.17.0) (2026-10-09)

### Features

* **core:** add kami html template ([c52b2ab](https://github.com/yamlresume/yamlresume/commit/c52b2ab55cff5292b69f783ed13abf15476cda31))
* **core:** add theme.colors.accent option for latex, html and docx layouts ([8ceea81](https://github.com/yamlresume/yamlresume/commit/8ceea819315bc0fa4cb4a7178bb7848896c52b52))

## [0.16.2](https://github.com/yamlresume/yamlresume/compare/v0.16.1...v0.16.2) (2026-10-04)

## [0.16.1](https://github.com/yamlresume/yamlresume/compare/v0.16.0...v0.16.1) (2026-09-20)


### ⚠ BREAKING CHANGES

* YAMLResume packages now require Node.js 22.0.0 or
newer; Node.js 20 is no longer supported.

* require Node.js 22 ([b6f1e97](https://github.com/yamlresume/yamlresume/commit/b6f1e9771e9177720eba5c966446ef3645d0626f))


### Features

* add 5 new samples ([da3350f](https://github.com/yamlresume/yamlresume/commit/da3350f085e2c9979b9479ddb1892f9705bb50cc))
* **html:** add showAnchors for section and entry fragment ids ([d820a29](https://github.com/yamlresume/yamlresume/commit/d820a29a520ac15bd5e0706e2e61d0f8d0dd0f69)), closes [#239](https://github.com/yamlresume/yamlresume/issues/239)


### Bug Fixes

* **docker:** register TeX Live's font trees with fontconfig ([f1caa23](https://github.com/yamlresume/yamlresume/commit/f1caa23334988b9f1a279b3f96ab6ab0860d3ed4))
* **playground:** avoid blank HTML previews ([b299bbf](https://github.com/yamlresume/yamlresume/commit/b299bbf6d3958fdb8671d03948d2b7e5cd24ad9d))

## [0.16.0](https://github.com/yamlresume/yamlresume/compare/v0.15.3...v0.16.0) (2026-08-28)


### Features

* **ai:** init a ai translate command ([dbab2bd](https://github.com/yamlresume/yamlresume/commit/dbab2bde2b6da2e4778fdcc45be54c1368061ee3))


### Bug Fixes

* **cli:** restore the ai command ([42497e0](https://github.com/yamlresume/yamlresume/commit/42497e091e0020ef6271f62c07d4f0cb09a1a482))
* **playground:** hide tablist scrollbar while keeping horizontal scroll ([ee48200](https://github.com/yamlresume/yamlresume/commit/ee48200f62673d40ab653129132e62e2867ef73e))
* **samples:** making withComments and withLayouts optional for getSampleResume ([e411592](https://github.com/yamlresume/yamlresume/commit/e4115923457f3dc0f733f6834379cca36f0ad6a6))

## [0.15.3](https://github.com/yamlresume/yamlresume/compare/v0.15.2...v0.15.3) (2026-08-27)


### Features

* **core:** make html layout advanced.footer optional ([8ced759](https://github.com/yamlresume/yamlresume/commit/8ced75933cb516f90c1748895b4c7ce01808bb35))


### Bug Fixes

* **cli,create-yamlresume:** use getErrorMessage for unknown errors ([ca85f1a](https://github.com/yamlresume/yamlresume/commit/ca85f1a5c8328e37dc94c4446ebeb5bf2ef9a5be))
* **cli:** update stale banner version ([df1b278](https://github.com/yamlresume/yamlresume/commit/df1b27862f711915fac5ac76718986c9ecd26f62))
* **playground:** guard layout access when resume has no layouts ([091c248](https://github.com/yamlresume/yamlresume/commit/091c2487a04662f0c16daa4363e40627b51e8b90))
* **playground:** include web harness in version bump and biome checks ([f1974fa](https://github.com/yamlresume/yamlresume/commit/f1974fa4f02b8f183fb24d0983ae4a4431756190))
* **playground:** ship Monaco workers and make Monaco loading SSR-safe ([e3bb327](https://github.com/yamlresume/yamlresume/commit/e3bb327dd5d46f9e1198b6ffe8c567dbd8aaba03))
* **playground:** use fileURLToPath for cross-platform alias paths ([0904750](https://github.com/yamlresume/yamlresume/commit/0904750a1f11d42ce828510ebda81e56329f69a7))

## [0.15.2](https://github.com/yamlresume/yamlresume/compare/v0.15.1...v0.15.2) (2026-08-26)


### Features

* **playground:** add vite web harness for local development ([05b7393](https://github.com/yamlresume/yamlresume/commit/05b7393601e460f46b67f32ed7195d501acfc711))
* **playground:** add yaml completion, validation and hover via monaco-yaml ([fd39594](https://github.com/yamlresume/yamlresume/commit/fd39594dba67e93fa3ef3d49c00e5447e4f57615))
* rename @yamlresume/node APIs ([248a4de](https://github.com/yamlresume/yamlresume/commit/248a4de49147428a3d81b3f5c48beec68cddb936))

## [0.15.1](https://github.com/yamlresume/yamlresume/compare/v0.15.0...v0.15.1) (2026-08-24)


### Features

* **cli:** add a small banner for v0.15.0 feature ([acb14cb](https://github.com/yamlresume/yamlresume/commit/acb14cb14bee63e3d456ef5827917f5cb4c46df0))
* init a new @yamlresume/node package ([e046d41](https://github.com/yamlresume/yamlresume/commit/e046d41ee6ae28097352488fa30ceb4c2857aa52))


### Bug Fixes

* call latex compiler multiple times when necessary ([992e73b](https://github.com/yamlresume/yamlresume/commit/992e73b3705f28f0d14bc9a4f1f2d1eaf3433d1d))
* **core:** more explicit for string type schema ([13f553f](https://github.com/yamlresume/yamlresume/commit/13f553f40674a7b192164a1e0bfc5585ca11eb98))

## [0.15.0](https://github.com/yamlresume/yamlresume/compare/v0.14.3...v0.15.0) (2026-08-21)


### Features

* **cli:** add new --language flag for new subcommand ([1330755](https://github.com/yamlresume/yamlresume/commit/13307550211031f64b0289bddda1f7c821ba648e))
* **cli:** add samples list command ([f8874a9](https://github.com/yamlresume/yamlresume/commit/f8874a9efc7a67660510037e4c6ff6595b1f74f2))
* **cli:** injects comments and layout for new --sample <resume> ([ce25273](https://github.com/yamlresume/yamlresume/commit/ce25273ec6c0c96880ce8b46ac77fc9808680a41))
* **cli:** support creating resumes from samples via --sample ([534ec22](https://github.com/yamlresume/yamlresume/commit/534ec2236ddb40a1029a5ac8f7408b222fde11c8))
* **cli:** use default en sample resume for new command without flags ([51311f7](https://github.com/yamlresume/yamlresume/commit/51311f7d4d03b395f35a07adb49259410a5e88a7))
* **samples:** add a new --dry-run mode for catalog build ([318a50e](https://github.com/yamlresume/yamlresume/commit/318a50eb635ecf27e55ef0c203defc840aadbaad))
* **samples:** add curated sample resumes for four positions ([37bac12](https://github.com/yamlresume/yamlresume/commit/37bac12e0634184695696699e4ecdd91347ae9ed))
* **samples:** add some new query APIs for samples ([520ddff](https://github.com/yamlresume/yamlresume/commit/520ddff8d049384d16430cad0e7a18607d17abe9))
* **samples:** new data analyst resume, perfect generation ([b99b8c0](https://github.com/yamlresume/yamlresume/commit/b99b8c0832a5e8e56a69e49c03abb427ac95e290))
* **samples:** re-generate all sample resumes ([741a160](https://github.com/yamlresume/yamlresume/commit/741a16058efad73849cc5a152e7b667854b191b7))
* **samples:** split build-catalog into meta, catalog and build scripts ([c607024](https://github.com/yamlresume/yamlresume/commit/c607024c5ef8734474dc0167cd53281996e53ee5))
* suppress warnings for node.js localStorage for both cli and samples ([26e1336](https://github.com/yamlresume/yamlresume/commit/26e133620511eac4eaaf229a5360aa4704c178d8))


### Bug Fixes

* build samples package before cli package in github action ([6a457d4](https://github.com/yamlresume/yamlresume/commit/6a457d400a97dace2e387db73b7b3100717132dd))

## [0.14.3](https://github.com/yamlresume/yamlresume/compare/v0.14.2...v0.14.3) (2026-08-17)


### Bug Fixes

* keep the helpful comments when generating resume ([35d0e3a](https://github.com/yamlresume/yamlresume/commit/35d0e3ace52a9af976e62f6bf24d3aa44d0ee500))

## [0.14.2](https://github.com/yamlresume/yamlresume/compare/v0.14.1...v0.14.2) (2026-08-09)


### Features

* accept --retry option for yamlresume ai generate ([8f91e2e](https://github.com/yamlresume/yamlresume/commit/8f91e2e250a73bc83ce5eb20aca79a147842b0e8))


### Bug Fixes

* silence the localStorage warnings ([004b527](https://github.com/yamlresume/yamlresume/commit/004b5272538287f547ef54eb47dca210ec7ff45b))

## [0.14.1](https://github.com/yamlresume/yamlresume/compare/v0.14.0...v0.14.1) (2026-07-31)


### Bug Fixes

* **ci:** forgot to bump @yamlresume/ai version to v0.14 ([f7ee740](https://github.com/yamlresume/yamlresume/commit/f7ee740d33ed78a8bb7deac2be363eb475feceee))

## [0.14.0](https://github.com/yamlresume/yamlresume/compare/v0.13.2...v0.14.0) (2026-07-31)


### Features

* allow CLI flags to override model and baseUrl for ai generate ([085db48](https://github.com/yamlresume/yamlresume/commit/085db481977ad4f428f3b37e2fec00a95b550862))
* init @yamlresume/ai package ([20495e8](https://github.com/yamlresume/yamlresume/commit/20495e8a6a9834f2503750ad4459ccb191f15ecb))
* revise ai generate help message with env docs ([203ea17](https://github.com/yamlresume/yamlresume/commit/203ea1700cf664858febfd2cc7a70e4ad029bd73))


### Bug Fixes

* **html:** stack calm template skills vertically when using keywords ([a3b2ee4](https://github.com/yamlresume/yamlresume/commit/a3b2ee4cac4d37b22a3357596eb1cd3c2b0f2480))
* lint and build warnings ([65b0d65](https://github.com/yamlresume/yamlresume/commit/65b0d653e70e4cb45f272cc286df791e6abd4c44))

## [0.13.2](https://github.com/yamlresume/yamlresume/compare/v0.13.1...v0.13.2) (2026-07-18)


### Features

* add docx layout to default layouts ([2577271](https://github.com/yamlresume/yamlresume/commit/25772714d069c142a1867613a51ffa1e8f1a6d99))
* **core:** add Discord to NETWORK_OPTIONS ([020cf54](https://github.com/yamlresume/yamlresume/commit/020cf54b328ecfc5ba4527b12e93a71e85d6ad2e))
* **core:** extend project description maxLength from 128 to 1024 ([6c31cb4](https://github.com/yamlresume/yamlresume/commit/6c31cb43e43e92cced741d6c42d00bd22e93faf5))
* enable docx engine for yamlresume new command ([11c54db](https://github.com/yamlresume/yamlresume/commit/11c54db13b22529ddf7c082673b71cb5c0fe50b0))
* **html:** add id attributes to section elements for anchor navigation ([2bef138](https://github.com/yamlresume/yamlresume/commit/2bef138920d5b62356f017e1162513aec60865d1))
* mark education's startDate optional ([caec2a6](https://github.com/yamlresume/yamlresume/commit/caec2a67b333057e023d345f9348ca03b93fb0b9))

## [0.13.1](https://github.com/yamlresume/yamlresume/compare/v0.13.0...v0.13.1) (2026-06-09)


### Bug Fixes

* **playground:** fix toolbar height and docx content scroll ([667d7a8](https://github.com/yamlresume/yamlresume/commit/667d7a82c70bac2daea607fdeb1e669d5ef924a9))
* silence the boring localStorage warnings ([e495605](https://github.com/yamlresume/yamlresume/commit/e495605999c4b80520379d5c0b4c3454372c4405))

## [0.13.0](https://github.com/yamlresume/yamlresume/compare/v0.12.3...v0.13.0) (2026-06-05)


### Features

* add Brazilian Portuguese locale ([67f88f5](https://github.com/yamlresume/yamlresume/commit/67f88f540ac6a2ebe26798291c28f43cba2f3371))
* enable docx preview for playground ([6317d64](https://github.com/yamlresume/yamlresume/commit/6317d64cd223f95b5d626e54085ebc403b360413))
* init docx engine ([569d422](https://github.com/yamlresume/yamlresume/commit/569d422b2277e2b4bbe606d32bd84c23c76ea737))
* show bold font for various labels and keywords ([d68d006](https://github.com/yamlresume/yamlresume/commit/d68d00646f2963252314f93d55af2e50fc0cb148))


### Bug Fixes

* **json2yamlresume:** preserve JSON Resume summary for work, projects, volunteer ([aee0532](https://github.com/yamlresume/yamlresume/commit/aee05327e83e2bdbde7e07206f9c44826d22590e))

## [0.12.3](https://github.com/yamlresume/yamlresume/compare/v0.12.2...v0.12.3) (2026-04-23)


### Features

* add showUrls options to show/hide urls ([3bf8db9](https://github.com/yamlresume/yamlresume/commit/3bf8db95363e662ee68b4f754c65e52c59b0be3b))
* **latex:** apply href with tel prefix for phone in jake template ([76f99cb](https://github.com/yamlresume/yamlresume/commit/76f99cbb80f139a22e2406af33ad2deb05fa9fc9))
* underline hrefs for moderncv templates ([cb02d74](https://github.com/yamlresume/yamlresume/commit/cb02d74171f9875f1b024d8b08800452b69b686f))

## [0.12.2](https://github.com/yamlresume/yamlresume/compare/v0.12.1...v0.12.2) (2026-03-31)


### Bug Fixes

* **cli:** enable --timeout flag to yamlresume build ([4f23339](https://github.com/yamlresume/yamlresume/commit/4f23339943a47c2c1520cd8d6c69787f5b231f6f))
* **locale:** improved wording of "present" keyword ([#192](https://github.com/yamlresume/yamlresume/issues/192)) ([2c559c4](https://github.com/yamlresume/yamlresume/commit/2c559c4151563e1573cdf66be4c44770d4ce1c49))

## [0.12.1](https://github.com/yamlresume/yamlresume/compare/v0.12.0...v0.12.1) (2026-03-26)


### Bug Fixes

* revise fontawesome7 compatibility with old texlive 2022 ([37cd895](https://github.com/yamlresume/yamlresume/commit/37cd8951c6fd570c8db8e8aee5fb03275f0fbf67))

## [0.12.0](https://github.com/yamlresume/yamlresume/compare/v0.11.2...v0.12.0) (2026-03-18)


### Features

* add Indonesian language support ([6583031](https://github.com/yamlresume/yamlresume/commit/6583031c8758f4b198f21236af3a3aee4e7c17e0))
* line spacing customization ([7d71ea6](https://github.com/yamlresume/yamlresume/commit/7d71ea6fdb153a1a396cec92db753ba5446222e3))
* new jake's resume template for latex engine ([a3de669](https://github.com/yamlresume/yamlresume/commit/a3de6691db94dd17547cf44718bb0a2bf55251f0))
* support year only dates ([439a766](https://github.com/yamlresume/yamlresume/commit/439a7663c62f54230389000e998d2f2467f6a1c4))


### Bug Fixes

* **core:** patch \homepage to support general URLs ([77c6956](https://github.com/yamlresume/yamlresume/commit/77c695689a66eeceb771fcf0ac1b9cb31e5f769b))
* set proper babel config for Indonesian ([efe4a03](https://github.com/yamlresume/yamlresume/commit/efe4a0377ee461cbf28086abf57bf329f241c1d2))

## [0.11.2](https://github.com/yamlresume/yamlresume/compare/v0.11.1...v0.11.2) (2026-03-04)


### Bug Fixes

* **locale:** Fixed type in Dutch translation ([542bd2e](https://github.com/yamlresume/yamlresume/commit/542bd2e879669d1155e1212eb99b104b53a5ba5a))
* **playground:** resolve @yamlresume/core type definition issue in dev ([#157](https://github.com/yamlresume/yamlresume/issues/157)) ([3a5b9cb](https://github.com/yamlresume/yamlresume/commit/3a5b9cb5ea08f2eed96bc5b9c91d5cff5461c9c5))

## [0.11.1](https://github.com/yamlresume/yamlresume/compare/v0.11.0...v0.11.1) (2026-02-03)


### Features

* implement a new `yamlresume doctor` command ([b5c6656](https://github.com/yamlresume/yamlresume/commit/b5c665684897742c5f42c4fb4f1b50eef93caea7))


### Bug Fixes

* add license to json2yamlresume and playground ([918f565](https://github.com/yamlresume/yamlresume/commit/918f565ad24456b826a206da71255a617cf7ab58))

## [0.11.0](https://github.com/yamlresume/yamlresume/compare/v0.10.2...v0.11.0) (2026-02-03)


### Features

* add German language support ([1727c00](https://github.com/yamlresume/yamlresume/commit/1727c00cb5f4a884f408f4ef31ea4f7f979d89c8))
* add Japanese language support ([4beb91d](https://github.com/yamlresume/yamlresume/commit/4beb91d86a4e3eef01a3bbda9ed38cbcb819dfa3))
* add packages/playground ([e1fda8f](https://github.com/yamlresume/yamlresume/commit/e1fda8fe4525bf53b71a91f97fa6581b187f1e13))
* fontFamily customization for html engine ([d78e198](https://github.com/yamlresume/yamlresume/commit/d78e198bf66fa020dab20bd5680f84b2c2fdc668))
* fontFamily customization for latex engine ([4c08d31](https://github.com/yamlresume/yamlresume/commit/4c08d31d38f1e4739c18443671533ca71163614f))


### Bug Fixes

* rename Turkey with Türkiye ([c340eb5](https://github.com/yamlresume/yamlresume/commit/c340eb57e4231ebb7181e2d8b956002b3a8c2bcd))

## [0.10.2](https://github.com/yamlresume/yamlresume/compare/v0.10.1...v0.10.2) (2026-01-16)


### Features

* add a timeout check for latex build ([594be62](https://github.com/yamlresume/yamlresume/commit/594be6201b817914a233b51d7b8cecf8290740b7))

## [0.10.1](https://github.com/yamlresume/yamlresume/compare/v0.10.0...v0.10.1) (2026-01-14)


### Features

* add advanced.footer and advanced.title for html ([5919206](https://github.com/yamlresume/yamlresume/commit/5919206db7bb8a0d9e452cfcb00ea3a2f8d3bced))
* allow description and keywords to html advanced ([99afac5](https://github.com/yamlresume/yamlresume/commit/99afac5d0568d81b03107102fcf9b04b35bb213a))
* init SDK setup for cli/create-yamlresume/json2yamlresume package ([0fb06fc](https://github.com/yamlresume/yamlresume/commit/0fb06fcacd11bce7134f361401c8149b6b635b00))

## [0.10.0](https://github.com/yamlresume/yamlresume/compare/v0.9.1...v0.10.0) (2026-01-05)


### Features

* add a new vscode html template ([b310a84](https://github.com/yamlresume/yamlresume/commit/b310a840fd50f635fe1b4f60ddfcaf6140a0f1cc))
* add Dutch (nl) language support ([b52c76f](https://github.com/yamlresume/yamlresume/commit/b52c76f530672b5cafc6e08858c2603cafe38a46))
* add latex paper size support ([#142](https://github.com/yamlresume/yamlresume/issues/142)) ([d604c1b](https://github.com/yamlresume/yamlresume/commit/d604c1b9906aac6e475ffbb46806cf89a64e6118))
* add showIcons option for html engine ([4b0e898](https://github.com/yamlresume/yamlresume/commit/4b0e898000ab90f6b4ed6e16618a9a3d07a7d11c))
* add showIcons option for latex engine ([b53f73d](https://github.com/yamlresume/yamlresume/commit/b53f73d9b4b04bf04b90236ef01da56062f8ca1f))


### Bug Fixes

* revise title case for schema ([fb5142f](https://github.com/yamlresume/yamlresume/commit/fb5142f5b44ebf067516d423d3ab9c85cb3d4612))

## [0.9.1](https://github.com/yamlresume/yamlresume/compare/v0.9.0...v0.9.1) (2025-12-22)


### Features

* more opinionated html font size options ([cb44dd3](https://github.com/yamlresume/yamlresume/commit/cb44dd3eb146cb420731150a4a10d6594b39c1a8))

## [0.9.0](https://github.com/yamlresume/yamlresume/compare/v0.8.1...v0.9.0) (2025-12-21)


### Features

* **refactor:** rename and split schemas ([52d1f4e](https://github.com/yamlresume/yamlresume/commit/52d1f4ede96f4c2257492338e5b0076211395b3a))
* **refactor:** rename and split types ([1d6e948](https://github.com/yamlresume/yamlresume/commit/1d6e9486288071fe2b537d2bdaf4d9998cc770f6))
* support HTML layout ([3a4221f](https://github.com/yamlresume/yamlresume/commit/3a4221f896ef7bdb7ed07643969ae2c6792484ec))


### Bug Fixes

* revise docs links for README and create-yamlresume ([a3147c6](https://github.com/yamlresume/yamlresume/commit/a3147c6e9ecd27bf7c349e055938ca69e295df8c))

## [0.8.1](https://github.com/yamlresume/yamlresume/compare/v0.8.0...v0.8.1) (2025-11-28)


### Bug Fixes

* align templates and languages list command output ([4f28843](https://github.com/yamlresume/yamlresume/commit/4f28843be21fe0b4f43c6d5d36beff115c752bc4))

## [0.8.0](https://github.com/yamlresume/yamlresume/compare/v0.7.5...v0.8.0) (2025-11-26)


### Features

* add French language support ([114227a](https://github.com/yamlresume/yamlresume/commit/114227ad2b4db6b1125c161ab81655067a8703a6))
* **breaking:** support multi layouts, starting with markdown ([56f38c2](https://github.com/yamlresume/yamlresume/commit/56f38c2c726898246ab3d7a0f1ab017989db33f3))
* **cli:** add engine column for templates list command ([16e4cc6](https://github.com/yamlresume/yamlresume/commit/16e4cc6d12f9a53cd1f8012fe0e04080eec9a5e9))
* move `layout.margins` to `layout.page.margins` ([d5935ea](https://github.com/yamlresume/yamlresume/commit/d5935ea82ad483a2842ad64276cb97d2af8da1f5))
* remove "S.A.R." postfix in Hong Kong and Macau ([c9b2712](https://github.com/yamlresume/yamlresume/commit/c9b2712aab02d41fe3ccd4d95c7ceb4edf3fee63))
* support --output/-o option for build/dev command ([ed39ff3](https://github.com/yamlresume/yamlresume/commit/ed39ff3ed44aa4820969b19a4870fa10481a488b))

## [0.7.5](https://github.com/yamlresume/yamlresume/compare/v0.7.4...v0.7.5) (2025-08-28)


### Bug Fixes

* include `.gitignore` in create-yamlresume npm packge ([ed6523a](https://github.com/yamlresume/yamlresume/commit/ed6523a7a9711a971fb26def848f34aef73af3aa))
* revise minimum length of headline from 8 to 2 ([8d030b4](https://github.com/yamlresume/yamlresume/commit/8d030b467bd04ad588077906ae31b35f73027972))

## [0.7.4](https://github.com/yamlresume/yamlresume/compare/v0.7.3...v0.7.4) (2025-08-27)


### Features

* add a new json2yamlresume package ([349709e](https://github.com/yamlresume/yamlresume/commit/349709e27fad86208d3dde051510384cc07bf880))
* add create-yamlresume package ([5baca0a](https://github.com/yamlresume/yamlresume/commit/5baca0a9bd94d861fc44221649258c2cb7fc303a))


### Bug Fixes

* remove space in margins's unit for DEFAULT_RESUME_LAYOUT ([d31f6bb](https://github.com/yamlresume/yamlresume/commit/d31f6bb17aebfa835636a1211cae592951acbfe3))

## [0.7.3](https://github.com/yamlresume/yamlresume/compare/v0.7.2...v0.7.3) (2025-08-17)


### Bug Fixes

* no `null`/`undefined` should be allowed in output PDF ([1a16b35](https://github.com/yamlresume/yamlresume/commit/1a16b351f290b274a155b94d45cbd72ee75cc226))
* revert "fix: normalize object leaf values for parsed resumes" ([9fa8c3f](https://github.com/yamlresume/yamlresume/commit/9fa8c3f9a64c8be0892e49273fa3f5bc8bbf3c9c))

## [0.7.2](https://github.com/yamlresume/yamlresume/compare/v0.7.1...v0.7.2) (2025-08-14)


### Bug Fixes

* adopt chokidar for more robust watch mode ([a684dfe](https://github.com/yamlresume/yamlresume/commit/a684dfef2c926a7ab2a9955632ea007c3cd2ce3f))

## [0.7.1](https://github.com/yamlresume/yamlresume/compare/v0.7.0...v0.7.1) (2025-08-11)


### Bug Fixes

* a critical security alert for a dev dependency form-data ([9ce7468](https://github.com/yamlresume/yamlresume/commit/9ce74683887b7c34ec65fd56f2bed31a7c84c1aa))
* move coalescifn to runtime dependency ([c911853](https://github.com/yamlresume/yamlresume/commit/c9118538b73c5e8d689189e256431303dc0f3533))

## [0.7.0](https://github.com/yamlresume/yamlresume/compare/v0.6.0...v0.7.0) (2025-08-10)


### Features

* add a dev sub-command ([8fd6265](https://github.com/yamlresume/yamlresume/commit/8fd62655d48ee6929671cf10b6b9acc8da1b2e5b))
* add Norwegian language translation ([#44](https://github.com/yamlresume/yamlresume/issues/44)) ([5cae8bf](https://github.com/yamlresume/yamlresume/commit/5cae8bf884fc84521621589fcbaa2a5b5853a0dc))
* render proper babel config for norwegian language ([b72a444](https://github.com/yamlresume/yamlresume/commit/b72a4441ad2542873f449bc35a265e7208eafbe7))
* support links with underline ([e6ab8a6](https://github.com/yamlresume/yamlresume/commit/e6ab8a6dab26ea60f98220c6b17574b4fff20bfb))


### Bug Fixes

* normalize object leaf values for parsed resumes ([cad07fd](https://github.com/yamlresume/yamlresume/commit/cad07fdda24357cf48af19b8dd55b4d1f3a937ce))
* revise font loading for CJK resumes in CTeX package ([80cf55d](https://github.com/yamlresume/yamlresume/commit/80cf55d7ea96dca573b6b2e35eab143cb9b04651))

## [0.6.0](https://github.com/yamlresume/yamlresume/compare/v0.5.1...v0.6.0) (2025-07-21)


### Features

* add docs link to sample resume preamble ([07de6d4](https://github.com/yamlresume/yamlresume/commit/07de6d4f75f55dc7d705c50b994b96ee29c2d6aa))
* aliasing sections with new titles ([e9b955b](https://github.com/yamlresume/yamlresume/commit/e9b955bb5df1edd3ba6f94590c88cfa6b86036ff))
* support section reordering ([4841635](https://github.com/yamlresume/yamlresume/commit/4841635b50d61da3ad836f104b545d8ac0d6b3c4))
* tolerate invalid date and fallback to string ([8c72cb3](https://github.com/yamlresume/yamlresume/commit/8c72cb3d68d84543525576472acf02eaf3ebc936))


### Bug Fixes

* missing the end dot in option schema message ([1e26c3b](https://github.com/yamlresume/yamlresume/commit/1e26c3b4c0f9f272b65ed242d1718897e902bb79))
* typo in name schema example ([ba4ae63](https://github.com/yamlresume/yamlresume/commit/ba4ae639f63f65062ad16860708e83fb92bdffdc))

## [0.5.1](https://github.com/yamlresume/yamlresume/compare/v0.5.0...v0.5.1) (2025-07-15)


### Features

* bump schema.json version from 0.5.0 to 0.5.1 ([2882a01](https://github.com/yamlresume/yamlresume/commit/2882a019d326a666e94278521ccfb6d8d87e920a))
* capitalize schema names to better align with types ([b1221b1](https://github.com/yamlresume/yamlresume/commit/b1221b19d129d28255b24b9344a6ce43348359a7))
* prettify yaml.parse error in clang style ([deb61bf](https://github.com/yamlresume/yamlresume/commit/deb61bf34703b7222e6f282100e2504adb093190))


### Bug Fixes

* fixed broken references in README.md ([#35](https://github.com/yamlresume/yamlresume/issues/35)) ([b992dba](https://github.com/yamlresume/yamlresume/commit/b992dba8c67ab4b474d7a0ba6cce0483e1835dd2))
* nullish fields should show metadata even when null ([682016b](https://github.com/yamlresume/yamlresume/commit/682016b9e474142322e7a886fb1fcff3e0ab5721))
* sort validate errors by line numbers ascendingly ([47e0db4](https://github.com/yamlresume/yamlresume/commit/47e0db401e7efcae3a547b18d73df4a1a1366a7f))
* sunset datetime for validation error message ([d34a6b0](https://github.com/yamlresume/yamlresume/commit/d34a6b0422fe5db77f05cf94ab32e0ed88c935f2))

## [0.5.0](https://github.com/yamlresume/yamlresume/compare/v0.4.2...v0.5.0) (2025-07-08)


### Features

* add `--no-validate` flag to build command ([4fc0ec2](https://github.com/yamlresume/yamlresume/commit/4fc0ec2474b5725c6c138a44c6e4c64410d842f6))
* add metadata for content schemas ([b16a200](https://github.com/yamlresume/yamlresume/commit/b16a200014b0bc0296a9185d87e8da3912f10ff4))
* add metadata for layout schemas ([59edb59](https://github.com/yamlresume/yamlresume/commit/59edb595147b6ff809b4490ea5cd66355b0c255f))
* add metadata to primitive schemas ([2a711df](https://github.com/yamlresume/yamlresume/commit/2a711dfd021f52ffc09de69bb6dd38a017086ae3))
* add resume schema ([4336dfa](https://github.com/yamlresume/yamlresume/commit/4336dfa86c4a2f1220a98496161d64bd0acc7f82))
* add validate command ([931fddd](https://github.com/yamlresume/yamlresume/commit/931fddd85fa2f062ec6225f0c915dc758a26b776))
* add yaml-language-server schema to sample resume ([e574220](https://github.com/yamlresume/yamlresume/commit/e574220ef8636b81f36697b0e5b56519760456ef))
* making optional field nullish ([8eb4d8d](https://github.com/yamlresume/yamlresume/commit/8eb4d8d484b69ce9a18f5b5d305784348e847e98))
* move fontspec config to layout.latex object ([a27f009](https://github.com/yamlresume/yamlresume/commit/a27f00995370a772c64e04ae1eeae222ba585f52))
* new zod schema for resume content ([fa9f3dd](https://github.com/yamlresume/yamlresume/commit/fa9f3dd1471649b3d2305b8a1f47a0dae406dbdd))
* new zod schema for resume layout ([7cd04df](https://github.com/yamlresume/yamlresume/commit/7cd04df7e25433ab6417dff5d6034abbe69f1d6c))
* sunset underline mark node in AST ([3a329be](https://github.com/yamlresume/yamlresume/commit/3a329be550e77df1f5aac8d0c819908c64a1f20f))


### Bug Fixes

* fix typo 'scalibility' to 'scalability' in fixtures ([6db8ec6](https://github.com/yamlresume/yamlresume/commit/6db8ec6b1967c0e5ae25463352c9ee8999c62aad))
* regenerate assets after fixing typos in resume.yml ([b6399c4](https://github.com/yamlresume/yamlresume/commit/b6399c406181bebd846f16d8973e22aaf0808a4a))
* revise option schema error message ([1007a8c](https://github.com/yamlresume/yamlresume/commit/1007a8c5006c21943a7fc73febdecef1a16f82c9))

## [0.4.2](https://github.com/yamlresume/yamlresume/compare/v0.4.1...v0.4.2) (2025-06-18)


### Features

* add 50+ languages ([790fe20](https://github.com/yamlresume/yamlresume/commit/790fe20772f284cb5be21a396d087a81e2028346))
* add some fancy badges ([c49a5e2](https://github.com/yamlresume/yamlresume/commit/c49a5e2514a4118e85fa5686442b298d9065c4db))
* default to MarkdownParser for renderer's summary parser ([6e7f219](https://github.com/yamlresume/yamlresume/commit/6e7f219488921b8eb902b5bb5242a76263e20df2))
* sunset TiptapParser and related tiptap code ([36b86b1](https://github.com/yamlresume/yamlresume/commit/36b86b192eeb0163850661af26a6ec32a9556434))


### Bug Fixes

* fallback to default value for unknown option ([f3edc01](https://github.com/yamlresume/yamlresume/commit/f3edc01cb69d39ea0e6393238a7207742f588a70))

## [0.4.1](https://github.com/yamlresume/yamlresume/compare/v0.4.0...v0.4.1) (2025-06-16)


### Bug Fixes

* align log output for build command ([ff771e6](https://github.com/yamlresume/yamlresume/commit/ff771e6d18204a8ed15b851b5ce7d2ae7594e465))
* tolerate undefined/null properties for resumes ([920da87](https://github.com/yamlresume/yamlresume/commit/920da87077d9cb703d7182980d94faab9eabe144))

## [0.4.0](https://github.com/yamlresume/yamlresume/compare/v0.3.3...v0.4.0) (2025-06-04)


### Features

* slugify locale language code ([68e1dbc](https://github.com/yamlresume/yamlresume/commit/68e1dbc41281ed0ba2444f3e8e1a02d73b054b30))
* support --no-pdf option for build command ([cdee633](https://github.com/yamlresume/yamlresume/commit/cdee633f66f787ca6d6694f33fe2602a78569756))

## [0.3.3](https://github.com/yamlresume/yamlresume/compare/v0.3.2...v0.3.3) (2025-06-03)


### Features

* dockerize yamlresume ([60a096c](https://github.com/yamlresume/yamlresume/commit/60a096c6259f58082892ce6a5cbed35901e3a851))
* make layout optional ([817059b](https://github.com/yamlresume/yamlresume/commit/817059b39310b4d65fd0bfd433df969b7aeee623))

## [0.3.2](https://github.com/yamlresume/yamlresume/compare/v0.3.1...v0.3.2) (2025-06-02)


### Bug Fixes

* throw error when non-basics summary is blank ([433cbe5](https://github.com/yamlresume/yamlresume/commit/433cbe5d353058257d0e5e49c80d5317776fe0aa))

## [0.3.1](https://github.com/yamlresume/yamlresume/compare/v0.3.0...v0.3.1) (2025-05-25)


### Bug Fixes

* render resumes with absent sections ([d171fc2](https://github.com/yamlresume/yamlresume/commit/d171fc26d79e0c1fbfc618aadcba95fb53030408))

## [0.3.0](https://github.com/yamlresume/yamlresume/compare/v0.2.4...v0.3.0) (2025-05-19)


### Features

* add option to toggle verbose logging ([6e37a12](https://github.com/yamlresume/yamlresume/commit/6e37a12d2e930811b7991a9e734df529178de706))
* migrate raw console.log to consola ([bc167a6](https://github.com/yamlresume/yamlresume/commit/bc167a6c0f093b975a24c4a51f5ff61fba42d2e7))
* revise build command output message ([e32c935](https://github.com/yamlresume/yamlresume/commit/e32c9356b49d1585abeb16ab3d82c377490efec1))
* revise error handling ([6e4e3d0](https://github.com/yamlresume/yamlresume/commit/6e4e3d091370f3e2f6825b3fc6646fd3ec224195))
* revise new command output message ([5e2a7b8](https://github.com/yamlresume/yamlresume/commit/5e2a7b875a4df30c4cfd59c1e87191b1bb3d3d59))


### Bug Fixes

* revise tectonic CLI flag ([ec3f663](https://github.com/yamlresume/yamlresume/commit/ec3f6633d2bf15a86de5ce91e649ed108c472c53))

## [0.2.4](https://github.com/yamlresume/yamlresume/compare/v0.2.3...v0.2.4) (2025-04-29)

## [0.2.3](https://github.com/yamlresume/yamlresume/compare/v0.2.2...v0.2.3) (2025-04-29)


### Bug Fixes

* wrong default resume name when call new command ([16dde80](https://github.com/yamlresume/yamlresume/commit/16dde8022cdb62a0591e0983d57fbbc783772533))

## [0.2.2](https://github.com/yamlresume/yamlresume/compare/v0.2.1...v0.2.2) (2025-04-29)

## [0.2.1](https://github.com/yamlresume/yamlresume/compare/v0.2.0...v0.2.1) (2025-04-29)


### Bug Fixes

* remove the deprecated mdast package ([63191de](https://github.com/yamlresume/yamlresume/commit/63191deb0021dde1660d4e53474552e7dea4076f))
* revise publish CI ([9a2302f](https://github.com/yamlresume/yamlresume/commit/9a2302fc18ac9d8b0976733677da5a48f9ea1754))

## [0.2.0](https://github.com/yamlresume/yamlresume/compare/v0.1.0...v0.2.0) (2025-04-29)


### Features

* rename init command to new command ([96d857f](https://github.com/yamlresume/yamlresume/commit/96d857f900186cbff088b9f33e670b58406ec374))

## [0.1.0](https://github.com/yamlresume/yamlresume/tree/v0.1.0) (2025-04-25)

Initial public release.

### Features

- support both XeTeX and Tectonic as typesetting engines
- support multiple resume templates: `"moderncv-banking" | "moderncv-casual" |
  "moderncv-classic"`
- support multiple languages: `"en" | "es" | "zh-Hans" | "zh-Hant-HK" |
  "zh-Hant-TW"`
- support optional Linux Libertine font for latin alphabet and Google Noto font
  for CJK characters