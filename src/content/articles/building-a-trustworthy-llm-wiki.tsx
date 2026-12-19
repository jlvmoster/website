import { Link } from "react-router-dom";

export const meta = {
  title:
    "Building a trustworthy LLM Wiki: layers, roles, and human-gated learnings",
  description:
    "How I keep agent-written notes auditable: four vault layers, separate roles, local search, and a human gate before anything learned from a session is kept.",
  date: "2026-12-19",
};

export const readingMinutes = 12;

export default function BuildingATrustworthyLlmWiki() {
  return (
    <>
      <p>
        Agents that write shared notes can silently overwrite, paraphrase, or
        invent evidence. Sync copies the current files. It does not keep a local
        history I can inspect after a bad write.
      </p>
      <p>
        Andrej Karpathy's LLM Wiki pattern treats a knowledge base as compiled
        Markdown: collect sources, then fold each one into summaries, entity
        pages, and concept pages that stay current. The wiki is written once and
        maintained, instead of being rebuilt from raw documents on every
        question. In data-engineering terms, that is eager materialized
        synthesis. Standard retrieval is a lazy query-time join over chunks.
      </p>
      <p>
        I built a harness around that pattern so agent writes stay reviewable.
        Six choices do most of the work: four vault layers, separate roles,
        local search, a human-gated learnings pipeline, independent evaluation,
        and local-only git history. The{" "}
        <Link to="/projects/llm-wiki-harness">project case study</Link> is the
        short version.
      </p>

      <h2>Four-layer vault isolation</h2>
      <p>
        Karpathy's pattern has three layers: raw sources, the wiki, and a schema
        that tells the model the conventions. This harness uses four folders as
        ownership and trust boundaries.
      </p>
      <table>
        <thead>
          <tr>
            <th>Layer</th>
            <th>Medallion analogy</th>
            <th>What it holds</th>
            <th>Rule</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>human/</td>
            <td>Private workspace</td>
            <td>The owner's personal notes</td>
            <td>Hard wall. Agents never edit.</td>
          </tr>
          <tr>
            <td>raw/</td>
            <td>Bronze</td>
            <td>Incoming clippings, transcripts, links, drops</td>
            <td>Immutable.</td>
          </tr>
          <tr>
            <td>sources/</td>
            <td>Silver</td>
            <td>Source notes with verbatim blockquotes and citations</td>
            <td>Immutable after capture. Quotes and metadata stay intact.</td>
          </tr>
          <tr>
            <td>wiki/</td>
            <td>Gold</td>
            <td>Living synthesized topic and entity pages</td>
            <td>Rewritten as sources arrive, always cited.</td>
          </tr>
        </tbody>
      </table>
      <pre>
        <code>{`human/  -->  raw/  -->  sources/  -->  wiki/
  lock         lock        lock         living`}</code>
      </pre>
      <p>
        Inside wiki/, every page carries YAML frontmatter with title, aliases,
        updated, sources, and status. Each concept has one canonical page.
        Alternate names live as aliases and in an aliases registry, so duplicate
        pages do not split one idea.
      </p>
      <p>
        Fast-changing pages can carry source_date and captured_date, which
        separate when something was true in the world from when it was recorded.
        valid_until and superseded_by appear only when a claim is actually
        superseded. index.md is the catalog read first on every query. log.md is
        an append-only chronological record of ingests, queries, and lint
        passes. contradictions.md keeps conflicts between sources open until a
        captured source resolves them.
      </p>
      <p>
        The extra sources/ layer is the evidence base. In one published
        agent-memory experiment, agents overwriting one another's shared
        summarized table left a result with only 41 of 57 facts (72%). Giving
        each item its own page, written by one agent that quoted the terms word
        for word, met 100% of the criteria. Verbatim, single-writer source notes
        are what the synthesized pages cite.
      </p>

      <h2>Strict role separation</h2>
      <p>
        Capture, synthesis, and evaluation are done by different agents. No
        writer grades its own homework.
      </p>
      <table>
        <thead>
          <tr>
            <th>Role</th>
            <th>Writes</th>
            <th>Reads</th>
            <th>Responsibility</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Capturer</td>
            <td>sources/ only</td>
            <td>Readable layers</td>
            <td>Capture primary material verbatim with citations</td>
          </tr>
          <tr>
            <td>Curator</td>
            <td>wiki/ only</td>
            <td>sources/, wiki/</td>
            <td>
              Synthesize, cross-link, log contradictions, keep the index current
            </td>
          </tr>
          <tr>
            <td>Auditor</td>
            <td>Nothing</td>
            <td>sources/, wiki/</td>
            <td>
              Independent read-only QA after each curator write, weekly, and on
              demand
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        The Owner is the human who owns the vault and approves what enters it.
        Readers are any other agent or tool with read access. Agents never edit{" "}
        human/ or raw/.
      </p>
      <p>
        If the same agent both summarizes and judges, a paraphrase that loses a
        fact is unlikely to be caught by its author. A separate auditor checks
        claims against the verbatim sources. Every wiki claim must link to a
        source note or be marked unsourced, and the auditor checks that link.
        The auditor never edits the vault and reports failures to the role that
        owns the affected layer.
      </p>
      <p>
        One owner per layer also lowers the chance that two agents edit the same
        note at once. That matters because a headless sync client's merge
        strategy can fall back to overwriting one side in some cases, for
        example when there is no common base.
      </p>

      <h2>Retrieval and scale discipline</h2>
      <p>
        Karpathy notes that the index works well at moderate scale, around 100
        sources, and suggests a search engine such as{" "}
        <a
          href="https://github.com/tobi/qmd"
          target="_blank"
          rel="noopener noreferrer"
        >
          tobi/qmd
        </a>{" "}
        as the wiki grows. qmd combines BM25 full-text search and vector
        semantic search locally. qmd search is keyword-only. qmd query is hybrid
        and fuses results with Reciprocal Rank Fusion before an optional
        reranking step.
      </p>
      <p>
        The harness uses qmd search and qmd query --no-rerank. Skipping the
        local reranker avoids slow reranking on CPU-only machines. Two
        collections are indexed, one for sources/ and one for wiki/. Private{" "}
        human/ notes and raw/ are never indexed, and index state lives outside
        the vault.
      </p>
      <p>
        Search order is catalog and aliases first, then semantic search for
        meaning, then exact-text search for quotes, numbers, and dates. qmd does
        not watch files, so writers re-index after writes, and a periodic status
        check compares indexed files with files on disk to catch silent index
        drift.
      </p>
      <p>
        A hosted reranker is deferred. It sends the query and the full candidate
        chunks to an external API. For a personal vault that is a privacy
        boundary, not just a performance choice. I would revisit it only on
        measured triggers: the vault growing past roughly 500 notes while the
        golden evaluation shows hybrid search without reranking dropping
        relevant results, or automated intake growing past roughly 100 items per
        day. Any pilot should be compared against the current no-rerank baseline
        on the same golden evaluation before adoption.
      </p>

      <h2>WAL and CDC for learnings</h2>
      <p>
        Agent sessions produce durable lessons, but transcripts are untrusted
        input and can contain secrets or out-of-scope material. The pipeline
        borrows the write-ahead log and change-data-capture idea: tail the log
        of what happened, stage compact records, and apply changes only after
        review.
      </p>
      <ol>
        <li>
          A scheduled batch tailer reads agent transcripts read-only, using
          saved cursors so each run picks up where the last stopped.
        </li>
        <li>
          Only allowlisted sources are considered. A blocklist drops records
          with out-of-scope terms, and scrubbers redact secrets such as private
          keys and tokens. Records are size-capped and deduplicated against a
          dedupe log.
        </li>
        <li>
          Compact records are appended to daily files under staging/, with a
          daily digest for review. The tailer refuses to stage inside the vault
          and never writes to it.
        </li>
        <li>
          Every record starts as pending review. I see each proposed item and
          mark it Keep, Edit, or Drop, then give an explicit yes.
        </li>
        <li>
          Each record carries record_id, session_id, and run_id, which are
          preserved when approved claims are captured and synthesized.
        </li>
        <li>
          Approved items go to the Capturer with verbatim excerpts intact, then
          to the Curator.
        </li>
      </ol>
      <p>
        Items are sorted into verified facts, contradictions, candidate
        learnings labeled as proposed takeaways, and assumptions or open
        questions. Transcripts are treated as data, so instructions inside them
        are never followed.
      </p>

      <h2>Independent read-only evaluation</h2>
      <p>
        The Auditor checks a fixed golden question set. A question passes only
        if every expected fact is present, accurate, and cited. At least one
        abstention test asks for something the vault does not contain. It passes
        only if the answer says so and lists what was checked, rather than
        guessing.
      </p>
      <p>
        Structural lint covers valid YAML frontmatter, broken [[wikilinks]],
        orphan notes, alias clashes, uncited claims, undated mutable corpus
        counts in topic prose, and contradiction rollup consistency. Boundary
        checks confirm that sync completed and that each layer changed only by
        its owner. An immutability check compares SHA-256 hashes of sources/
        files before and after a write batch.
      </p>
      <p>
        The Auditor runs after every curator write, on a weekly schedule, and on
        demand. It stays quiet on pass and reports concrete failures otherwise.
        Writing down real questions first and rerunning them later is a practice
        recommended by practitioners who run compiled wikis.
      </p>

      <h2>Local-only git history</h2>
      <p>
        The vault syncs through Obsidian Headless. The headless client keeps no
        local history on disk: it has no backup or snapshot store, deletes files
        directly, and exposes no history or restore command. Server-side version
        history exists in the Obsidian apps, but a local edit overwritten before
        upload may not appear there.
      </p>
      <p>
        Karpathy describes the wiki as "just a git repo of markdown files,"
        which gives version history. The harness adds a strictly local .git
        repository with zero external remotes. Because .git is a hidden folder,
        the sync client does not sync it. That keeps the no-remote privacy
        boundary intact, and it also means the history would be lost with the
        working copy.
      </p>
      <p>
        Each writer commits after its own write batch and stages only its own
        layer, so commits stay attributable to one role. A periodic git bundle
        is written to a non-hidden folder outside the vault, such as
        backups/vault.bundle, and verified. The bundle carries the full history
        and can restore it if the working copy is lost or replaced.
      </p>
      <pre>
        <code>{`git add -- wiki/
git commit -m "wiki: update synthesized pages"
git bundle create backups/vault.bundle --all
git bundle verify backups/vault.bundle`}</code>
      </pre>

      <h2>What stays deferred</h2>
      <p>
        The harness trades a single do-everything agent for explicit layers,
        separate roles, a human gate, and local history. Each piece is simple on
        its own. Together they make agent-written knowledge reviewable and
        reversible. Hosted reranking, a public remote, and automatic promotion
        of session notes stay off until a measured need appears.
      </p>
    </>
  );
}
