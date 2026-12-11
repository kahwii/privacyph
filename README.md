# PrivacyPH — Data Privacy Act Compliance Assistant

A retrieval-augmented assistant that answers Philippine data privacy
compliance questions for small and medium businesses, with a citation to the
governing issuance on every statement — and a refusal when the corpus does not
contain the answer.

Built because SMEs here carry real obligations under RA 10173 but rarely have
a data privacy lawyer or a full-time DPO, and the questions they ask are
repetitive and answerable from public text.

**[privacyph.vercel.app](https://privacyph.vercel.app)**

![A grounded answer, with the provisions it rests on in the margin](docs/screenshots/answer.png)

*Every statement carries the section it came from, and the authorities sit
beside the answer rather than underneath it.*

![An out-of-corpus question, declined, with no citations](docs/screenshots/refusal.png)

*Asked something the corpus does not cover, it says so and cites nothing. The
reading beside it — retrieved, no answer found in it — distinguishes a question
the search could not reach from one the model read and could not answer.*

> Corpus verified: 23 November 2026 · 25 issuances · 548 indexed sections

**Built with heavy use of an AI coding assistant.** Every figure below can be
recomputed from a file committed to this repository, and where a judgement was
made by the assistant rather than by me, it says so.

---

## What it does

**1. Grounded Q&A.** Section-level retrieval over RA 10173, its IRR, and
current NPC circulars and advisories. The model answers only from retrieved
text and cites it inline as `[NPC-16-03, RULE V, SECTION 18]`. When the
retrieved context does not answer the question, it says so and cites nothing.

**2. Breach notification wizard.** Guided intake that applies the three-element
notification test, computes the 72-hour deadline, flags the cases where no
postponement is permitted, and drafts a notification with the four required
parts. No model call — pure logic, 11 unit tests, answers in under a second.

**3. Compliance scorecard.** *(planned)* Questions across five dimensions,
scored per dimension with a prioritised gap list.

## Results

Measured by `npm run eval` over `eval/questions.csv` — 39 questions, 33
scorable and 6 deliberately out of corpus. Raw per-question output is committed
under `eval/results/`, so every figure below can be recomputed from a file in
this repository rather than taken on trust: retrieval and language figures from
`2026-11-24T14-23-33-070Z.csv`, marker compliance from
`2026-11-24T13-57-37-995Z.csv` — the most recent run in which all six controls
generated an answer, since a control whose generation never ran cannot be
scored either way.

| Metric | Result | |
|---|---|---|
| Retrieval accuracy | **93.9%** | 31/33 — governing issuance present in the retrieved set |
| Top-1 accuracy | **57.6%** | 19/33 — governing issuance ranked first |
| Multi-hop coverage | **72.7%** | 8/11 — both issuances found where two are needed |
| Marker compliance | **100%** | 6/6 out-of-corpus questions declined *with* the refusal marker — see Limitations |
| English / Tagalog | 92.6% / 100% | 25/27 and 6/6 |
| Answer quality | 4.50 / 5 | 16 answers, scored against the cited provisions — see caveat below |
| Unit tests | 47 passing | breach logic, chunker, citation grounding, reranking, quota |

The questions do not name the issuance they are looking for. "Do we have to
tell the NPC anything about the systems we run?" rather than "which circular
governs registration" — which is how a DPO actually asks, and considerably
harder to retrieve against. An earlier 16-question version of this benchmark
scored 100%, and that number meant very little: several of its questions named
the circular in the question.

### The refusal is not done by the threshold

All six out-of-corpus questions were declined — and **none of them was caught
by the retrieval floor**. Every one scored above it and was refused by the
model after reading what came back.

| | Cosine similarity |
|---|---|
| On-topic questions | 0.614 – 0.750 |
| Out-of-corpus controls | 0.506 – 0.724 |

The ranges overlap, and not marginally: *"What does Singapore's PDPA require
for breach notification?"* scored **0.724**, higher than fourteen legitimate
questions. On a corpus where every document shares one legal register, a
plausible-sounding foreign statute is lexically indistinguishable from a real
one.

So `MIN_SIMILARITY` cannot be the defence, and raising it would reject good
questions before it rejected that one. The model-level `INSUFFICIENT_CONTEXT`
check is what actually prevents fabricated answers; the floor is a backstop for
the case where retrieval returns nothing at all.

### What the two misses have in common

Both failures share one cause, which the per-question CSV makes visible:

- *"A breach exposed CCTV footage of our customers. What are our duties?"* →
  retrieved the CCTV circular, missed breach management entirely.
- *"Our cloud provider stores our data in Singapore. Is that allowed?"* →
  retrieved the security circular, missed cross-border transfers.

In both, the question's vocabulary points at one domain while the governing
issuance sits under a legal term the question never uses — it says "stores in
Singapore", not "cross-border transfer". Rephrased as *"we share customer data
with a partner company abroad"*, the same cross-border advisory is retrieved
first. This is lexical mismatch rather than a ranking problem, which pointed at
hybrid retrieval as the next intervention rather than more tuning of
`RETRIEVAL_TOP_K`. So it was built and measured. It lost.

### No invented citations, across 78 of them

`npm run check-citations` re-reads the corpus PDFs and checks that every
citation in a result file names a section that actually exists in the document
it names. Over the 18 answers of the run above:

| | |
|---|---|
| Citations emitted | 78 (47 distinct, across 10 issuances) |
| Citations that do not resolve | **0** |

That is the failure mode this tool had to avoid above all others, because it is
the one a reader cannot catch without opening the issuance themselves. It is
now checked rather than hoped for, and the check carries its own negative
control — `--self-test` feeds it a fabricated section number and a fabricated
document and fails if either passes.

What it does not establish is that those sections say what the answers claim.
That is still scored by hand in `answer_score_1to5`. A clean run here narrows
the question from *"is any of this made up?"* to *"is this reading correct?"*,
which is the one a human can actually answer.

### Answer quality, and who judged it

Retrieval accuracy says the governing issuance came back. It says nothing
about whether the answer read it correctly. That is scored by hand in
`answer_score_1to5`, against the sheet `scripts/scoring-sheet.mjs` produces,
which prints the text of each cited section underneath the claim citing it.

| | |
|---|---|
| Answers scored | 16 |
| Mean | **4.50** / 5 |
| Distribution | nine 5s, six 4s, one 3 |
| Correct refusals | 2, deliberately off the scale — see below |

**These scores were assigned by the AI assistant that helped build the
system, not by an independent reader.** That is a real weakness and it is
stated here rather than buried: a model grading work it helped produce has an
obvious interest in the result. Every score carries a `score_basis` naming the
provision it was checked against, so the judgement is auditable rather than
asserted — but auditable is not the same as independent, and the number should
be read with that discount.

Every 4 is the same shape: correct and grounded, with something missing. #2
omits the 72-hour deadline. #17 answers a CCTV breach question without
touching the CCTV circular it had retrieved. #20 covers data sharing but not
the cross-border transfer the question asked about. #4 and #12 cite a summary
table and a preamble where an operative section says the same thing. The one
3, #9, frames the right of erasure entirely as consent withdrawal, which would
mislead a reader whose lawful basis is contract.

Two answers are refusals and are not scored 1-5 at all. A rubric written for
answers cannot grade a refusal: "so hedged it is useless" and "correct to
decline" are not the same verdict, and collapsing them would punish the
behaviour this tool exists to have. They are recorded as correct refusals with
their reasoning.

### One of the benchmark's own questions is mis-keyed

Scoring surfaced a defect in the benchmark rather than in the system. Question
25 — *"We ask customers to present an ID before entering. Can we keep a
photocopy?"* — is keyed to `NPC-2023-03`, Guidelines on Identification Cards.
That circular's Section 1 scopes it to PICs that **issue** ID cards; it says
nothing about collecting or copying a customer's ID. Searching all 25
documents for photocopy, reproduction or ID collection returns nothing on
point.

So the corpus does not answer that question, the model was right to decline,
and `retrieval_hit` counted it as a hit because the mis-keyed document was
returned first. One of the 33 scorable questions is therefore measuring
nothing, and the retrieval figures above include it. The fix is to rewrite or
drop the question and re-run; that has not been done, so the numbers stand as
measured with this known flaw rather than being quietly restated.

It is worth noting how it was found. Not by the harness, which cannot tell a
retrieved document from a relevant one — by reading an answer against the
provision it cited.

### Hybrid retrieval was built, measured, and is not the default

`supabase/hybrid.sql` adds a `tsvector` column over the same chunks and fuses
dense and lexical rankings with Reciprocal Rank Fusion (k = 60). It runs behind
a flag — `npm run eval -- --mode=hybrid` — because the benchmark says dense is
better:

| Metric | dense *(default)* | hybrid |
|---|---|---|
| Retrieval accuracy | **93.9%** (31/33) | 87.9% (29/33) |
| Top-1 accuracy | 57.6% (19/33) | 57.6% (19/33) |
| Multi-hop coverage | **72.7%** (8/11) | 63.6% (7/11) |
| English | **92.6%** (25/27) | 88.9% (24/27) |
| Tagalog | **100%** (6/6) | 83.3% (5/6) |

The aggregate hides the interesting part. Hybrid fixed exactly the question it
was designed for — *"A breach exposed CCTV footage of our customers"* now
retrieves breach management, which dense missed. It did not fix the other
lexical-mismatch miss. And it broke three questions dense had answered,
including the only Tagalog failure in either run: *"Magkano ang multa kapag
hindi kami nag-register sa NPC?"*

That Tagalog regression is the predicted one. The full-text configuration is
`english`, so a Tagalog question contributes almost no usable lexemes while the
few that survive stemming — proper nouns, `NPC` — pull the lexical ranking
toward documents that merely mention them. On English questions the lexical
side is a second opinion; on Tagalog questions it is noise with a vote.

One intervention, one question fixed, three broken. The honest conclusion is
that lexical fusion is the wrong tool for this corpus as configured, not that
it needs another round of tuning — every document here shares one legal
register, so term overlap carries much less signal than it would across a
heterogeneous corpus. A language-aware full-text configuration, or restricting
fusion to questions that look like citation lookups, would be the next thing to
measure. Neither is implemented, because neither has been measured.

The code stays in the repository. A negative result that is reproducible is
worth more than a deleted branch.

### Tagalog

Six Tagalog questions, all retrieved correctly. The sample is too small to
claim parity, but it is evidence against the obvious worry — that a Tagalog
question against an English corpus would degrade retrieval — and the harness
now scores the two languages separately so a regression would show.

## Design decisions worth defending

**A second vendor, and it says when it answered.** Gemini's free tier sheds
load under demand, and when it does it sheds all of it: six models, swept for
forty seconds, every one refusing or timing out. No retry strategy fixes that,
because the capacity is not there to retry into — four were tried before this.

What fixes it is a different company's capacity. Groq speaks the OpenAI
chat-completions shape this file already implements, so the fallback is a base
URL, a key and a model list rather than a new adapter. It is unset by default:
without `FALLBACK_API_KEY` the behaviour is exactly as before.

Two things make this a fallback rather than a second guess. It is **visible** —
an answer from the second vendor is labelled *answered by the fallback
provider* in the meta line, for the same reason a degraded answer says so.
And it is **measurable** — `LLM_FORCE_FALLBACK=1 npm run eval` scores it
against the same 39 questions.

It was measured, on its first night, and the result changed the design.
With the primary out of quota, the fallback answered all 22 warmed questions
and **declined ten of them** — every Tagalog question and the supersession
case among them, all of which the primary answers correctly. `gpt-oss-120b`
reads the refusal rule more strictly than Gemini does.

What settled it was not which model is better but what the reader sees. A
decline shows nothing: no citation, no provision, by design. The degraded
path shows the governing provisions in full, with links. So **a fallback that
declines is dropped and the source text served instead**; only a fallback
answer carrying citations is kept, and none of its refusals is ever cached.
The primary's own refusals are untouched — those are measured, and refusing
when the corpus does not cover a question is the behaviour this tool exists
to have.

The fallback mechanism itself worked on the first real outage: 36 primary
failures, the second vendor answered every one. The model was the wrong fit;
the design was not.

On data handling, which matters more than usual here: Groq's Data Processing
Addendum commits to not training on customer content, and Zero Data Retention
is available to all accounts in Data Controls. Its own documentation is
inconsistent about default retention — the page body says inference data is
not retained, the page metadata says thirty days — so ZDR is enabled rather
than relied on by default.

**Answers are cached, and failures are not.** Retrieval is ours and has never
failed under measurement; generation is rented, and on a free tier Google
sheds it first when the models are busy. On 25 November 2026 six models, swept
repeatedly for forty seconds, all returned 503 — and nothing in this
repository can fix that.

What it can do is make sure the questions a visitor actually asks have already
been answered. `answer_cache` keys on the question, the system-prompt version
and the retrieval mode, so changing the prompt or switching to hybrid misses
every existing row rather than serving answers written under rules no longer
in force. `npm run warm-cache` fills it from `docs/warm-questions.json`,
starting with the four landing-page starters — the questions the opening
screen invites you to click.

A degraded answer is never cached. Storing the failure would make it
permanent, which is the opposite of the point, so the warming script simply
keeps asking until the model is reachable.

**Section-aware chunking with a fallback strategy.** Fixed-size chunking cuts
across section boundaries, which is particularly destructive on statutes: a
question about the 72-hour notification window should retrieve one whole
section, not the tail of one and the head of another. `src/lib/chunk.ts`
splits on the structural markers these issuances use (`RULE V`, `SECTION 18`,
`Sec. 3`). Two of the 25 documents — the 2017-era advisories — carry no section
numbers at all, only bare title lines, so when the marker pass finds too few
sections to be believable, a heading pass runs instead. Measured across the
corpus: 23 documents parse by marker, 2 by heading.

**Running heads are stripped before chunking.** PDF extraction repeats the
document title and date on every page. Left in, they land inside section
bodies and let a query match a page header rather than the provision it was
looking for.

**Supersession is passed as context, not retrieved.** `match_chunks` filters
out issuances that have been replaced — correct for "what are the rules", and
exactly what makes "is the 2020 CCTV advisory still in force?" unanswerable,
since only the filtered-out rows can answer it. The replacement table is three
rows that change about once a year, so it is cached and passed with every
prompt. The data was always in the database; it just never reached the model.

**Graceful degradation when generation fails.** Retrieval and generation fail
independently. When every generation model is unavailable — routine on a free
tier — the retrieval result is still correct, so the assistant returns the full
text of the governing provisions with their citations instead of an error. On
a legal question the source text is arguably the better answer anyway.

**Superseded issuances are kept, not deleted.** `is_current = false` with
`superseded_by` set, filtered out of retrieval but preserved in the record.
Deleting them would throw away the audit trail.

**No citations behind a refusal — checked three ways, because two of them can
be missed.** An honest refusal and a confident answer are both just text to the
server. Attaching a Sources list to "I do not have this" implies those sources
support something. The retrieval floor catches the case where nothing came
back; an `INSUFFICIENT_CONTEXT` marker catches the case the model declares.

Neither caught the real one. Asked for the maximum GDPR fine in Germany, the
model declined correctly and simply did not write the marker, and four
Philippine issuances were about to be rendered under a refusal about German
law. The marker is an instruction the model has to remember, and the benchmark
had been counting compliance with that instruction while calling it refusal
accuracy.

So the third check reads what the model actually wrote: an answer containing no
citation is not grounded, whatever prefix it carries. Rule 2 requires a
citation for every substantive statement, which makes this the system's own
definition rather than a heuristic bolted on. It is the only one of the three
that cannot be forgotten.

It costs something. A supersession answer — *"the 2020 CCTV advisory was
replaced by NPC Circular No. 2024-02"* — is correct and cites nothing, because
it is answered from the repealed-issuances list rather than from a chunk, so it
loses its sources panel too. Showing nothing is the smaller error, and the
trade is recorded rather than special-cased away.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend + API | Next.js 15 (App Router), TypeScript | One deployable unit; API routes keep keys server-side |
| Database + vectors | Supabase Postgres + pgvector | One store for corpus, embeddings and logs |
| Auth | Supabase Auth with RLS | Row-level policies; see `supabase/schema.sql` |
| Embeddings | `gemini-embedding-001` at 1536 dimensions | Matryoshka output sizing matches `vector(1536)` |
| Generation | Gemini, native endpoint, model fallback chain | Free tier; chain ordered by measurement |

## Setup

```bash
npm install
cp .env.example .env.local
npm run setup-env          # prompts for the three credentials
```

1. Create a Supabase project. Run `supabase/schema.sql`, then
   `supabase/grants.sql`, then `supabase/cache.sql`, in the SQL Editor. `supabase/hybrid.sql` is optional
   and only needed to reproduce the hybrid comparison above; the app does not
   use it by default.
2. `npm run fetch-corpus` — downloads 24 of the 25 PDFs. RA 10173 is served
   from behind Cloudflare and must be saved by hand; the script prints the link.
3. `npm run ingest` — chunks, embeds and loads the corpus (~6 minutes).
4. `npm run dev` — http://localhost:3000

Useful while working:

```bash
npm test                                           # 19 unit tests
npm run eval                                       # retrieval benchmark (dense)
npm run eval -- --mode=hybrid                      # the same benchmark, hybrid
npm run warm-cache                                 # fill the answer cache
LLM_FORCE_FALLBACK=1 npm run eval                  # benchmark the second vendor
npm run check-citations                            # every citation vs the PDFs
node scripts/inspect-chunks.mjs                    # chunking report, no API cost
node --env-file=.env.local scripts/list-models.mjs # what the key can actually use
node --env-file=.env.local scripts/probe-gemini.mjs
```

`scripts/inspect-chunks.mjs` is the one to reach for first when retrieval looks
wrong: it reports sections per document and flags any document the chunker
failed to understand, without spending a single embedding call.

## Corpus

25 issuances, listed with their sources in `docs/corpus-sources.md`, which is
generated from `docs/corpus.json`. The PDFs themselves are not committed —
every one is public and re-fetchable with `npm run fetch-corpus`.

Includes RA 10173 and its IRR; the breach management, security, consent,
legitimate interest, administrative fines, registration, CCTV, identification
card, data sharing and loan-related circulars; and advisories on deceptive
design patterns, cross-border transfers, AI systems processing personal data,
data scraping, DPO designation and privacy impact assessments. Three superseded
issuances are retained with their replacements recorded.

## Limitations

- General information, not legal advice. The UI says so on every page.
- The corpus is a snapshot. Amendments to RA 10173 have been pending in
  Congress across several sessions, and the NPC issues new circulars regularly.
- The benchmark is 39 questions and self-authored. Written by the same person
  who built the retriever, which is a real limit on what it can prove.
- **Answer correctness was scored by the assistant that helped build the
  system.** Each score names the provision it was checked against, so it can
  be audited line by line, but it is not an independent judgement and should
  be discounted accordingly. An independent reader scoring the same 16 answers
  is the single cheapest improvement available to this benchmark.
- Free-tier generation is frequently rate-limited; the degradation path exists
  because of it. The limit is a daily one, enforced per Google Cloud project,
  so a benchmark run and the live site draw on the same allowance unless they
  are given separate projects — see Before deploying. When it is exhausted
  every answer is served as source text until it resets at midnight Pacific.
- **The refusal marker is unreliable, and the benchmark measures the marker
  rather than the refusal.** The model declines correctly far more often than
  it remembers to write `INSUFFICIENT_CONTEXT`. The app no longer depends on
  it (see above), but the benchmark still counts it, so the figure reported as
  refusal accuracy is really marker compliance. It now says so, and prints any
  unmarked control for a human to read rather than scoring it automatically.
- Not built for real client data. RLS confines users to their own rows, but
  this has had no security review.

## Before deploying

- [ ] **Rotate both credentials.** The Supabase secret key and the Gemini API
      key used during development were pasted into a chat and a screenshot
      while setting this up. Create replacements, update `.env.local` via
      `npm run setup-env`, delete the old ones, and do not paste or screenshot
      the new values anywhere.
- [ ] Run the Supabase security advisor and confirm RLS is reported clean on
      all six tables.
- [ ] Confirm `.env.local` is untracked: `git status --porcelain .env.local`
      should print nothing.
- [x] Set the same environment variables in Vercel; none of the secret ones
      prefixed `NEXT_PUBLIC_`.
- [ ] **Give production its own Google Cloud project, not just its own key.**
      Gemini rate limits are enforced per project, so a second key in the same
      project shares one daily quota with everything else — and a benchmark
      run is roughly a hundred generation calls. Three eval runs in one
      evening exhausted the free tier, and every visitor to the live site got
      the degraded source-text answer until the quota reset at midnight
      Pacific. Create a separate project, use its key in Vercel only, and keep
      the development key for `npm run eval`. A separate key is still worth
      having for the security reason — a leak in one place does not reach the
      other — but it does not solve this.
- [ ] Give Supabase production its own key for the same security reason.
- [x] **Keep the database awake.** Free Supabase projects pause after a week
      of too little activity, which for a portfolio project is the normal
      state. `GET /api/health` reads real rows from `documents` and `chunks`
      and touches no language model; `.github/workflows/keepalive.yml` calls
      it daily and fails loudly if the site does not answer. It started as one
      bare count twice a week: every run succeeded, and Supabase still warned
      on 11 December that the project had too little activity. Their threshold
      is unpublished, so this is a stronger guess, not a proven one. The endpoint is `force-dynamic` — cached at
      the edge it would report success without ever reaching the database,
      keeping nothing awake and saying everything was fine.

## Deployment

Pushing to `main` deploys. Environment variables live in Vercel project
settings and are not read from the repository.

`DEV_DNS_SERVERS` is local only and must never be set in Vercel. It exists
because the machine this was built on has a virtual network adapter whose DNS
resolver answers nothing, and Windows prefers it; the override makes Node
resolve through 1.1.1.1 instead. A deployment has no such problem.

## Roadmap

- [x] Expand the benchmark: paraphrased questions, multi-hop questions, a
      Tagalog subset scored separately
- [x] Hybrid lexical + dense retrieval — built, measured, rejected as the
      default (see above); kept behind `--mode=hybrid`
- [ ] A language-aware full-text configuration, so the lexical side stops
      penalising Tagalog questions, then re-measure the hybrid comparison
- [ ] Make the refusal marker reliable, or detect refusal from the answer
      rather than from a prefix the model has to remember to write
- [ ] Admin dashboard: query volume, unanswered questions, feedback, confidence
      distribution
- [ ] Compliance scorecard across five dimensions
- [ ] Breach wizard PDF export
- [ ] A/B the newer `gemini-embedding-2` against `gemini-embedding-001` —
      re-ingest in full and compare retrieval accuracy, since vectors from
      different models are not comparable
- [ ] LLM-as-judge for answer correctness, validated against the manual scores
