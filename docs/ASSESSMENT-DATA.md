# Assessment data audit — v3

V4 display update (2026-12-11): the extension version is now
`ielts-application-families-pilot-1-display-2`. Four context items gained explicit
target words; display metadata distinguishes words from sentences. No item,
choice, answer, frequency, family membership or sampling threshold changed.
Counts below remain unchanged. See [V4 record](ASSESSMENT-V4.md).

## Application and family pilot (2026-12-10)

`backend/data/assessment-readiness.v1.json` adds 12 written application items
(4 context meaning, 4 paraphrase, 4 collocation) and 6 base/derived pairs with
2 items per pair (12 family items): 24 items total. A session selects 6
application items and 3 pairs (6 family items). These are original AI-assisted
editorial questions maintained as project content, not copied IELTS or Nation
test items. No third-party test-content licence is claimed. Independent teacher
review and student calibration remain outstanding.

Construct references only (no questions copied):
- [IELTS scoring overview](https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail)
- [Nation vocabulary test resources](https://www.wgtn.ac.nz/lals/resources/paul-nations-resources/vocabulary-tests)

Application items have no invented frequency or calibrated difficulty rank.
The family counting unit is a **sampled base-word/derived-word pair**, counted
once only after both members are tested. It is not an exhaustive morphological
family, an independent random sample of English families, or a total-size
estimate. Neither incomplete pairs nor unasked items count as wrong. Selected
pair members are excluded from earlier recognition/application prompts to
reduce answer priming. Pairs still have dependent responses; the report makes
no confidence-interval or probability claim.

## Recognition bank (retained from v2)

Checked 2026-12-05. This is an uncalibrated evidence pilot, not Nation's VST,
a K1–K15 bank, or an estimate of total English vocabulary.

## Counts and counting units

| Zipf band | Unchanged legacy | Independent addition | Total | Added verbs | Added adjectives | Added abstract nouns |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ≥5 | 9 | 29 | 38 | 9 | 9 | 11 |
| 4–5 | 107 | 22 | 129 | 7 | 7 | 8 |
| 3–4 | 123 | 20 | 143 | 7 | 8 | 5 |
| >0–3 | 17 | 25 | 42 | 9 | 8 | 8 |
| Total | 256 | 96 | 352 | 32 | 32 | 32 |

Bands use inclusive lower bounds and exclusive upper bounds; zero frequencies
are rejected. The final band is **0 < Zipf < 3**. Entries count unique lowercase
word forms, each with one tested sense. They are not lemmatized families: e.g.
`develop` and `development` would not be merged. Corpus frequencies aggregate
word-form uses, including multiple senses/POS; they are not sense frequencies.
352 is pool coverage, never a student's recognized count.

## Legacy content, unchanged

`data/recognition_v3_pilot.json` contains 309 English-to-Chinese questions from the
Daily V3 master derived from the user's source PDF and earlier editorial revisions.
The unchanged `data/assessment-frequency.v1.json` admits 256; 53 proper-case or
non-single-word prompts are excluded. Options and correct mappings were retained.
Source hashes continue to be tested. IELTS/difficulty/list numbering is not used
as frequency and no daily learning collection was expanded by this change.

This legacy bank is strongly thematic. Its 9 highest-frequency items and
predominantly noun-only coverage cannot provide the requested balanced layers
alone. Mapping seven animal categories to one capped topic further limits its
usable capacity. The sampler reports shortages rather than weakening quotas.

The repository still does not establish third-party redistribution permission
for the original PDF/Chinese questions. Existing use inside this project is not
a finding that those materials are freely redistributable. No new content
license is assigned to them.

## Independent expansion and review status

`backend/data/assessment-independent.v1.json` contains 96 **AI-assisted original
editorial items** written for this project: 32 verbs, 32 adjectives and 32 abstract
nouns. Each has a short original context and four Chinese options. No external
dictionary entry, VST question, commercial definition, BNC/COCA list or existing
teaching prompt was copied. These are not presented as a published validated bank.
No third-party dictionary license is being claimed for this original text, and
no new repository-wide content license is imposed.

The record explicitly says `ai-authored-unvalidated-pilot`. Structural checks,
context/sense inspection and distinct same-POS choices are **not** independent
teacher approval or psychometric validation. Human review and student piloting
remain required before using results for consequential placement. Short contexts
can cue meaning; item quality and topical familiarity are not calibrated.

Terms were editorially selected for broader POS/topic coverage, then assigned
bands from actual wordfreq output. Three draft candidates (`tergiversate`,
`objurgate`, `velleity`) returned zero and were replaced before inclusion with
`prevaricate`, `excoriate`, `vacillation`, all with positive observed frequency.
No frequency, percentile, item-difficulty parameter or word-family membership
was invented. Rare editorial words expand content variety but do not demonstrate
coverage of an entire low-frequency vocabulary band.

## Frequency source, attribution and license

Source: **wordfreq 3.1.1, English `best`, Robyn Speer**.

- [Pinned published package and metadata](https://pypi.org/project/wordfreq/3.1.1/)
- [Upstream data notice](https://github.com/rspeer/wordfreq/blob/master/NOTICE.md)
- [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [Bundled version 3.1.1 notice and citations](assessment-data/wordfreq-notice.txt)

The previous audit linked a nonexistent GitHub `v3.1.1` ref; the reproducible
version reference is the published package above. Installed version metadata
and its license text were inspected. The generator rejects other versions.

`data/assessment-frequency.v1.json` and the new
`backend/data/assessment-independent-frequency.v1.json` are derived frequency
metadata under **CC BY-SA 4.0**. The new file extracts each selected lowercase
word's English Zipf score and ID, records the original-question SHA-256, source,
counting unit, attribution, license and modification description. It contains
no Chinese content. Retain the attribution, license link, bundled notice and
modification description when redistributing that derived dataset. Original
question text and legacy content are separate; this notice does not relicense them.

Credit also includes wordfreq's sources: Google Books Ngrams, Leeds Internet
Corpus, Wikipedia, ParaCrawl, OPUS/OpenSubtitles and SUBTLEX by Marc Brysbaert and
colleagues. SUBTLEX is freely available data. Full acknowledgements and citations
are in the bundled notice. The package's **code** is Apache 2.0; its **data** has
the separate license above. Wordfreq/Python are development-only tools, not
frontend or Worker dependencies.

Reproduce the new metadata with `wordfreq==3.1.1` installed:

```sh
python scripts/build-assessment-independent-frequency.py
```

It runs offline, reads UTF-8 explicitly, refuses absent/zero frequencies, and
prints the actual per-band/POS counts. Tests verify source hash, unique forms,
coverage and license metadata. `.gitattributes` keeps text LF across Windows and
Unix so byte hashes remain reproducible.

## Sources not imported and unresolved coverage

BNC/COCA lists and Nation test questions were not copied: this task did not
establish permission to redistribute an adapted Chinese test bank. ECDICT was
not imported because its aggregation of upstream dictionary content needs more
than the repository-level MIT label to settle this use. The independent original
items plus licensed corpus metadata avoid claiming either source's endorsement.

Still missing: representative frequency sampling, broad function-word coverage,
multiple-sense assessment, productive vocabulary, a cleared complete word-family
frame and empirical calibration. Word-form frequency is neither exact difficulty
nor word-family membership. Consequently **all new reports are evidence-only**:
no pool-size extrapolation, guessing-adjusted count, confidence interval or
English-total number is produced.
