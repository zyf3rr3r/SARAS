---
name: antislop-copywriting
description: "Copy and text skill for antislop. Use when writing or editing prose: headlines, tone, CTAs, and anti-AI-writing patterns. Load with the core."
allowed-tools: Read Write Edit Glob Grep
---
# antislop-copywriting

> Anti Slop: Rules for AI Coding Agents. Copy & Text skill

> Part of the antislop system. Read together with `antislop.md` (the core). This skill deep-dives the copy and text concern: headlines, CTAs, tone, value propositions, and the patterns that make AI-written prose easy to spot. It references core rules by number and never duplicates or renumbers them. Load it when the task writes or edits marketing copy, product copy, landing-page text, or any prose meant for people to read.

## How to use this skill

- Load together with `antislop.md` whenever the task is copy or text work. The core holds the mechanism (the purpose test, the three tiers, the Delivery Gate) and the hard bans (R-02, R-15, R-16, R-17, R-18, R-36, R-38). This skill holds copy-specific depth that the core does not.
- Every pattern has the same shape: **The pattern**, **Why it reads as AI**, **Before** (the slop), **After** (the fix), with the governing core rule cited as R-XX.
- Two rules apply to everything below:
  - **Never invent facts** (R-17, R-36, R-38). A rewrite adds no fact, name, number, date, quote, or citation that is not in the source text or supplied by the user. Specificity comes from the source or the user, not from the rewrite. If a sentence needs real detail to work, ask for it or write the plain version without it.
  - **Do not over-sterilize.** Avoiding AI patterns is half the job. Copy with no voice is as obviously machine-made as copy full of AI tells (R-37). When a user supplies a voice, keep it.
- The Delivery Gate in the core remains the gate. The "Copywriting Skill Checklist" at the end of this file is the copy-specific supplement to run alongside it.

---

## Tone & Voice

### Empty AI Vocabulary

- **The pattern:** verbs and abstract nouns stacked to sound impressive without saying anything: *unlock, elevate, empower, delve, showcase, testament, landscape (abstract), journey, robust, game-changer, next-level, seamless, cutting-edge, revolutionary*.
- **Why it reads as AI:** these words appear far more often in machine-written text. They signal intent to impress, not intent to inform, and they are the fastest way to mark a page as AI-generated.
- **Before:**
  > Unlock the power of seamless collaboration to elevate your team's journey to the next level.
- **After:**
  > Work with your team in one shared space.
- **Rule:** R-16 (buzzwords), R-36 (no fabricated claims).

### Significance Inflation

- **The pattern:** "the future of X", "marking a pivotal moment", "a testament to", "revolutionizing", "a new era of", "watershed moment for the industry".
- **Why it reads as AI:** the claim has no evidence behind it, and the sentence reads the same no matter what the product does. It is ceremony where content should be.
- **Before:**
  > Our platform is marking a pivotal moment in the evolution of team productivity, ushering in a new era of work.
- **After:**
  > Our platform cuts the time your team spends on status meetings.
- **Rule:** R-36 (no fabricated claims), C-5 (evidence over claims).

### Empty Claims and Social Proof with No Evidence

- **The pattern:** "Trusted by thousands of teams", "industry-leading", "world-class", "loved by customers everywhere", with nothing named or verifiable.
- **Why it reads as AI:** a trust claim without evidence is a confession. It fills the space a real customer name, a real number, or a real use case should occupy.
- **Before:**
  > Trusted by thousands of teams worldwide. Industry-leading technology loved by customers everywhere.
- **After:**
  > Used by the support teams at [customer names, only if real]. If there are no real customers to name, cut the claim entirely.
- **Rule:** R-17 (data and numbers), R-18 (testimonials), R-36 (no fabricated claims), C-5.

### Weasel Attributions

- **The pattern:** "Experts say", "industry observers", "people report", "leading analysts believe", "studies show", "research suggests", with no one named.
- **Why it reads as AI:** the attribution exists to make an unsourced claim feel authoritative. If the authority is real, name it; if not, the claim does not get a costume.
- **Before:**
  > Experts say this approach dramatically improves conversion.
- **After:**
  > [Name the source or cut the sentence. Example with a real source: "In a 2024 study by [named firm], this approach improved conversion by [real figure]."]
- **Rule:** R-36, C-5.

### Persuasive Authority Tropes

- **The pattern:** "at its core", "the real question is", "what really matters", "fundamentally", "the deeper issue", "the heart of the matter".
- **Why it reads as AI:** these phrases pretend to cut through noise to a deeper truth, then restate an ordinary point with extra ceremony.
- **Before:**
  > At its core, what really matters is whether your team can move faster.
- **After:**
  > Whether your team can move faster depends on how quickly you can merge changes.
- **Rule:** R-36.

### Chatbot Closers and Openers

- **The pattern:** "I hope this helps!", "Let me know if you have any questions", "Would you like me to expand on this?", "You're welcome!", "Certainly!", "Absolutely!", "Great question!", "Feel free to reach out", "Let me know if you need anything else".
- **Why it reads as AI:** these are conversation artifacts, not copy. They appear when model chat output is pasted straight into a deliverable.
- **Before:**
  > Here is an overview of our pricing. I hope this helps! Let me know if you'd like me to break down any tier.
- **After:**
  > Here is our pricing. The Starter tier includes three seats and community support.
- **Rule:** R-36.

### Fake-Candid Openers

- **The pattern:** "Honestly?", "Let's be honest", "Here's the thing", "Real talk", as a theatrical pause before an ordinary point.
- **Why it reads as AI:** a person being honest usually just says the thing. The pause-and-reveal is manufactured intimacy.
- **Before:**
  > Is it worth the price? Honestly? It depends on how often you'll use it.
- **After:**
  > Whether it is worth the price depends on how often you'll use it.
- **Rule:** R-36.

### Signposting Announcements

- **The pattern:** "Let's dive in", "Here's what you need to know", "In this article we'll explore", "Without further ado", "Let's explore", "Let's take a look", "Let's break this down".
- **Why it reads as AI:** announcing what you are about to do instead of doing it is meta-commentary. It slows the reader and gives the text a tutorial-script feel.
- **Before:**
  > Let's dive into how caching works in Next.js. Here's what you need to know.
- **After:**
  > Next.js caches data at multiple layers, including request memoization, the data cache, and the router cache.
- **Rule:** R-36.

### All-Caps Emphasis

- **The pattern:** a whole sentence, clause, or phrase in ALL CAPS inside a paragraph to shout emphasis: "The launch is ready and WE NEED TO MOVE NOW before the window closes."
- **Why it reads as AI:** caps-as-emphasis is a blunt instrument the model reaches for to manufacture urgency instead of writing emphasis into the sentence. In long text it reads as shouting, and it flattens the real peaks by making everything loud.
- **Before:**
  > This is our last chance to win this customer, and WE MUST ACT IMMEDIATELY before they choose a competitor.
- **After:**
  > This is our last chance to win this customer. If we do not respond today, they will choose a competitor.
- **Rule:** R-36. (R-06 covers uppercase labels with wide tracking as a design choice; this pattern is the prose case: caps inside a paragraph doing the emphasis work.)
- **Not a ban:** a genuine headline, a deliberately shouted line in a voice that shouts, or a single all-caps word used once as an accent can keep its caps. The tell is caps used sentence after sentence to do the emphasis the words should do. Minimize, do not strip every cap.

### Actorless Passive

- **The pattern:** the passive voice with the actor deleted: "the decision was made to sunset the free tier", "the pricing page has been updated", "mistakes were made".
- **Why it reads as AI:** the model does not know who acted, so it writes around it. The team that shipped the thing does know, and says so. Deleting the actor also quietly removes accountability from the sentence, which is why the shape survives in corporate copy and nowhere else.
- **Before:**
  > The pricing page was updated to reflect the new tiers.
- **After:**
  > We rewrote the pricing page to show the new tiers.
- **Rule:** R-02 (text must feel natural and human).
- **Not a ban:** passive is the right choice when the actor is unknown, irrelevant, or deliberately withheld ("the server was restarted at 03:00"), and when the object is the real subject of the paragraph. The tell is passive chosen by default, page after page, with an actor that was available the whole time.

### Inanimate Subject, Human Verb

- **The pattern:** an abstraction given agency: "the data tells us", "the design decides", "the complaint becomes a fix", "the roadmap wants to focus on retention".
- **Why it reads as AI:** it sounds active while naming nobody, so it passes a passive-voice check and still hides the actor. It also flatters the product, since a dashboard that "understands" is doing something no dashboard does.
- **Before:**
  > The dashboard understands what your team needs and surfaces the right numbers.
- **After:**
  > The dashboard opens on the three metrics your team checks every morning.
- **Rule:** R-02, R-16 (specific language over claims).
- **Not a ban:** ordinary product verbs are fine, and so are established idioms. "The report shows", "the form submits", "the filter narrows the list" describe what the thing does. The tell is a verb that needs a mind behind it: understands, knows, decides, wants, believes, cares.

---

## Rhythm & Structure

### Rule of Three Overuse

- **The pattern:** every idea forced into a group of three to sound complete: "innovation, inspiration, and insights".
- **Why it reads as AI:** real lists have the number of items the content requires. A forced trio is a rhythm tell, and it appears across every section at once.
- **Before:**
  > Attendees can expect keynote sessions, panel discussions, and networking opportunities. They'll leave with innovation, inspiration, and industry insights.
- **After:**
  > The event includes talks, panels, and time for informal networking between sessions.
- **Rule:** R-05 (page structure), R-36.

### Negative Parallelism and Tailing Negations

- **The pattern:** "It's not just X, it's Y", "Not only X, but also Y", and clipped fragments tacked on as emphasis: "no guessing", "no wasted motion". Also the multi-negation countdown: "It's not the price. It's not the features. It's the trust."
- **Why it reads as AI:** the construction is a formula the model reaches for to sound emphatic, whether or not the emphasis is earned. The multi-negation countdown inflates the reveal.
- **Before:**
  > It's not just a dashboard, it's a command center. The options come from the selected item, no guessing.
- **After:**
  > The dashboard shows the data you select. The options come from the selected item without forcing you to guess.
- **Rule:** R-36.

### Aphorism Formulas

- **The pattern:** "X is the language of Y", "X is the currency of Z", "X is not a tool but a mirror", "Efficiency becomes a trap when", "the architecture of trust", "X becomes a trap".
- **Why it reads as AI:** a reusable formula that sounds profound without adding precision. It gestures at a point instead of stating it. Distinct from significance inflation (which puffs up an event's importance): this pattern manufactures a general law out of a specific observation.
- **Before:**
  > Symmetry is the language of trust. Efficiency becomes a trap when teams forget the human layer.
- **After:**
  > Symmetric layouts feel more predictable to users. Teams can over-optimize workflows and miss how people actually work.
- **Rule:** R-36.
- **Carve-out:** quotations and established idioms ("time is money") are attributed speech or common coin; leave them.

### Staccato Drama

- **The pattern:** a run of short declarative fragments to manufacture a punchline: "It had no preference. No prior. No nostalgia."
- **Why it reads as AI:** one short sentence for emphasis is fine; a run of them sounds engineered. The rhythm is even, the effect is theatrical.
- **Before:**
  > Then the old rules were gone. No templates. No defaults. No safety.
- **After:**
  > The old rules no longer applied, and every page had to be designed from scratch.
- **Rule:** R-36.

### Synonym Cycling

- **The pattern:** swapping synonyms to avoid repeating a word: "the protagonist faces a challenge, the main character must adapt, the central figure persists". Also: "developers… engineers… practitioners… builders" in the same paragraph.
- **Why it reads as AI:** models rewrite to dodge repetition penalties. Human writers repeat the clearest word when it is clearest.
- **Before:**
  > The checkout is fast. The process is quick. The flow is speedy.
- **After:**
  > The checkout is fast. Everything happens in three clicks.
- **Rule:** R-36.

### False Ranges

- **The pattern:** "from X to Y" where X and Y are not on a meaningful scale: "from onboarding to scale", "from first click to final invoice, and everything in between".
- **Why it reads as AI:** the range is an impressive-sounding frame that covers nothing specific.
- **Before:**
  > From first touch to final invoice, and everything in between.
- **After:**
  > Handles quotes, invoices, and payment reminders.
- **Rule:** R-36.

### Generic Future-Narrative Closers

- **The pattern:** "May become one of the most important narratives of the next cycle", "could become the defining trend of the coming decade", "is poised to become the next major chapter in X." Modal (may/could/will/is poised to) + "become" + (one of) the most [adjective] + (narrative/story/trend/theme).
- **Why it reads as AI:** grammatically a prediction but contains no testable content. AI defaults to this shape when it needs to close without committing to a falsifiable claim.
- **Before:**
  > Our platform may become one of the most important tools in the productivity landscape.
- **After:**
  > [Cut the closer or state a falsifiable claim the source supports.]
- **Rule:** R-36, C-5.

### Hedge-Stacked Predictions

- **The pattern:** stacking a modal with a hedge adverb: "could potentially create", "may eventually unlock", "might ultimately transform". Either word alone is acceptable; the stack asserts nothing while sounding cautious.
- **Why it reads as AI:** each hedge cancels the next, leaving a sentence that communicates uncertainty without communicating substance.
- **Before:**
  > This approach could potentially unlock significant growth for your team.
- **After:**
  > This approach may reduce onboarding time. [Keep the one qualifier the source supports.]
- **Rule:** R-36.

### Uniform Paragraph Length

- **The pattern:** repeated same-size paragraphs whose boundaries do not follow the argument. Every paragraph is three sentences; the rhythm sounds mechanical.
- **Why it reads as AI:** real writing alternates short and long. AI writing tends toward an even, mid-length cadence.
- **Fix:** adjust boundaries around source-supported ideas, not imposed short/long quotas.
- **Rule:** R-36.

### Formulaic Openings

- **The pattern:** pieces that open with broad context before getting to the point: "In the rapidly evolving world of software development...", "In today's fast-paced digital landscape...", "In an era where..."
- **Why it reads as AI:** throat-clearing that delays the actual content.
- **Before:**
  > In today's competitive landscape, businesses need more than just a tool.
- **After:**
  > [Start with the point.]
- **Rule:** R-36.

---

## Honesty & Evidence

### Fabricated Specifics

- **The pattern:** invented numbers, testimonials, names, dates, or features that look realistic but are not real.
- **Why it reads as AI:** a specific-looking fabrication is worse than a vague claim, because it reads as honest while being false. This is the one pattern that is a defect even when it sounds more human.
- **Before:**
  > Trusted by 10,000+ teams. "Antislop cut our review time in half." - Sarah Chen, VP Engineering at [fictional company].
- **After:**
  > If no real customer exists, write no number and no quote. Say what the product does instead. Any real statistic needs a real source (R-17, R-36).
- **Rule:** R-17, R-18, R-36, R-38, C-5.

### Speculative Gap-Filling

- **The pattern:** when the writer does not know a fact, they write a sentence about not knowing it, then invent plausible filler: "the company was likely founded in the 1990s", "she maintains a low profile".
- **Why it reads as AI:** a guess dressed as fact. The model cannot find a source, so it papers over the gap.
- **Before:**
  > While specific details are limited, the founder likely started small and grew through word of mouth.
- **After:**
  > The founding details are not documented in our sources. (Or omit the sentence entirely. State a date only if a source provides one.)
- **Rule:** R-17, R-36.

### Generic Positive Conclusion

- **The pattern:** "The future looks bright", "Exciting times lie ahead", "This is a major step in the right direction", "Only time will tell", "One thing is certain", "As we move forward".
- **Why it reads as AI:** an upbeat send-off that restates nothing and promises nothing. It pads the ending with optimism instead of information.
- **Before:**
  > The future looks bright for our customers as we continue our journey toward excellence.
- **After:**
  > (Cut the sentence. End on the last concrete fact, or state real plans if they exist.)
- **Rule:** R-36.

### Notability Name-Dropping

- **The pattern:** piling on prestigious citations to manufacture credibility: "cited in The New York Times, BBC, Financial Times, and The Hindu." Also: rapid-fire historical analogies — "like the printing press, the telegraph, and the internet before it."
- **Why it reads as AI:** the list substitutes for a real argument. One relevant, supported reference beats four name-drops.
- **Before:**
  > Featured in major publications across the globe.
- **After:**
  > [Name the one citation that is real and relevant, or cut.]
- **Rule:** R-36, C-5.

### Vague Third-Party Validation

- **The pattern:** "an outside party measuring the same models and putting us on top", "independent testing confirms", "third-party benchmarks show we lead", "analysts agree". The authority is unnamed and the claim unfalsifiable.
- **Why it reads as AI:** the reader cannot check who measured what, against whom, or on what terms.
- **Before:**
  > Independent testing consistently confirms we outperform the competition.
- **After:**
  > [Name the benchmark, the methodology, and the result — or cut the claim.]
- **Rule:** R-36, C-5.
- **Carve-out:** specifically attributed, checkable validation stays: a named benchmark, a linked report, a dated audit ("SOC 2 Type II, audited by Prescient Assurance").

### "Real/Actual" Adjective Inflation

- **The pattern:** "real on-chain tokenomics", "actual reward sustainability", "genuine utility", "true product-market fit". Using real/actual/genuine/true as an empty intensifier on an abstract noun implies the rest of the field is fake without naming what makes this instance real.
- **Why it reads as AI:** common in tech/startup content where the writer wants to signal sophistication without stating specifics.
- **Before:**
  > We offer genuine utility and real product-market fit.
- **After:**
  > [Drop the adjective. Add a specific claim only when the source supplies it.]
- **Rule:** R-36.
- **Carve-out:** if the sentence explicitly names what the fake/superficial version is, leave it. "Real on-chain settlement, not bridged IOUs" is honest contrastive writing.

---

## Hygiene & Markdown

### Em Dashes

- **The pattern:** the em dash character (`—`) used as an aside or connector: *"institutions — not the people — continue"*.
- **Why it reads as AI:** it is one of the most reliable AI tells, and the core bans it outright.
- **Rule:** R-02 forbids the em dash in any text. Replace each one, in rough order of preference: a period (start a new sentence), a comma (a tight aside), a colon (introduce an explanation), parentheses (a true aside), or restructure the sentence. Also catch spaced em dashes (` — `) and double hyphens (` -- `) used the same way. Hard max: zero. If one is kept for structural reasons (e.g. a list item with a bolded lead term), it must not be a mid-sentence prose splice.
- **Before:**
  > The policy — announced without warning — affects thousands of workers.
- **After:**
  > The policy, announced without warning, affects thousands of workers.
- **Before:**
  > You don't say "Netherlands, Europe" as an address — yet this mislabeling continues.
- **After:**
  > You don't say "Netherlands, Europe" as an address, yet this mislabeling continues.
- **False positive:** many editors and journalists use em dashes deliberately. On its own an em dash is not proof of AI. It counts when it sits in a cluster with other tells (R-02 still bans it in output, but do not rewrite the user's deliberate style without saying so).
- **Voice override:** if the user provides a writing sample that uses em dashes at a certain frequency, match the sample's frequency instead of cutting them all (see Voice calibration).

### Boldface Overuse

- **The pattern:** every key term bolded mechanically: "**OKRs**, **KPIs**, **BMC**". One bolded phrase per major section at most, or none.
- **Why it reads as AI:** emphasis everywhere is emphasis nowhere. The page shouts at the reader.
- **Before:**
  > It blends **OKRs**, **KPIs**, and **visual strategy tools** for planning.
- **After:**
  > It blends OKRs, KPIs, and visual strategy tools for planning.
- **Rule:** R-36.
- **Carve-out:** the structural labels inside the antislop rules themselves (the `**FORBIDDEN**` / `**REQUIRED**` markers in `antislop.md`) are documentation conventions, not the mechanical bold-every-key-term pattern above, and are exempt.

### Excessive Quotation Marks

- **The pattern:** long text studded with quotation marks: quoting words that do not need quoting, scare quotes around ordinary terms, and quotes used as a default for emphasis or hedging.
- **Why it reads as AI:** models reach for quotation marks as a default way to add distance, irony, or emphasis without writing it into the sentence.
- **Before:**
  > The "solution" "streamlines" your "workflow" so you can "focus" on "what matters."
- **After:**
  > The solution streamlines your workflow so you can focus on what matters.
- **Rule:** R-36.
- **Not a ban:** dialogue, short stories, quoted real sources, and titles of works keep their quotes. The tell is quotes doing the work the sentence should do.

### Inline-Header Lists

- **The pattern:** list items that start with a bolded header followed by a colon: "- **User Experience:** The UX has been improved".
- **Why it reads as AI:** the header restates what the item already says. It is a formatting habit, not a structure.
- **Before:**
  > - **User Experience:** The interface is easier to use.
  > - **Performance:** Load times are faster.
  > - **Security:** Data is encrypted.
- **After:**
  > The update improves the interface, speeds up load times, and encrypts data in transit.
- **Rule:** R-36.
- **Carve-out:** the `- **Tell:**` / `- **Why:**` / `- **Fix:**` headers that structure every antislop skill entry are a documentation convention, not the header-restates-the-item habit above, and are exempt.

### Excessive Bullet Lists

- **The pattern:** bullet-heavy sections whose content is not genuinely list-like. Feature comparisons, step-by-step instructions, and API parameters stay as lists. The tell is bullets used to compress prose that should flow.
- **Why it reads as AI:** AI defaults to bullet lists to organize output. Content that should read as connected argument gets fragmented.
- **Fix:** convert bullet-heavy sections to prose when the content is not genuinely list-like. Report the structural problem when rewriting is outside the authorized scope.
- **Rule:** R-36.

### Bare Noun Phrase Bullets

- **The pattern:** a list of 5+ consecutive bullet items where each item is a short (6 words or fewer) adjective-plus-noun phrase with no verb: "Stable mining efficiency / Reliable pool connectivity / Optimized performance / Low error rates".
- **Why it reads as AI:** every item is the same grammatical shape, parallel in length, and none of them assert anything checkable. The symmetry is the tell.
- **Before:**
  > - Stable mining efficiency
  > - Reliable pool connectivity
  > - Optimized performance
  > - Low failed share rates
  > - Effective hardware utilization
- **After:**
  > [Convert to prose claims using the source's specific data, or rewrite items as full statements.]
- **Rule:** R-36.
- **Not a ban:** genuine list content (changelog entries, todo lists, parameter docs, ingredient lists) where bare noun phrases are the correct form stays as lists.

### Emojis in Headings

- **The pattern:** decoration emojis leading headings or bullets: 🚀 Launch, 💡 Key insight, ✅ Next steps.
- **Why it reads as AI:** the emoji carries no information. It decorates instead of communicating.
- **Before:**
  > 🚀 **Launch Phase:** The product ships in Q3
  > 💡 **Key Insight:** Users prefer simple pricing
- **After:**
  > The product ships in Q3. User research showed a preference for simple pricing.
- **Rule:** R-36.
- **Exception:** social posts may use one or two emoji sparingly, at the end of a line, never mid-sentence.

### Hashtag Stuffing

- **The pattern:** long trailing hashtag blocks (6 or more hashtags on a single short post), usually mixing a project-specific tag with broad category tags (#AI #Crypto #Web3 #Innovation #FutureTech #Technology).
- **Why it reads as AI:** the block is near-universal in LLM-generated social content and rare in thoughtful human posts. The categorical tags do nothing for discoverability and read as bot output.
- **Fix:** 2-3 specific tags max, or none. If a hashtag would not help a reader find related work, it is filler.
- **Rule:** R-36.

### Filler Phrases

- **The pattern:** "In order to" for "to", "Due to the fact that" for "because", "At this point in time" for "now", "It is important to note that" for nothing, "In terms of", "The reality is that", "When it comes to".
- **Why it reads as AI:** filler inflates the sentence without adding meaning. It is padding a model adds to sound formal.
- **Before:**
  > In order to achieve this goal, it is important to note that we need more data.
- **After:**
  > To reach this goal, we need more data.
- **Rule:** R-36.

### Excessive Hedging

- **The pattern:** multiple qualifiers stacked on one claim: "could potentially possibly", "may perhaps".
- **Why it reads as AI:** hedging everywhere makes the text sound evasive. One qualifier does the work.
- **Before:**
  > This could potentially possibly be the reason the feature went unused.
- **After:**
  > This may be why the feature went unused.
- **Rule:** R-36.

### Copula Avoidance

- **The pattern:** AI avoids "is" and "has" by substituting fancier verbs: "serves as", "features", "boasts", "presents", "represents". These sound like a press release.
- **Why it reads as AI:** the substitution reaches for a verb that sounds more active while saying nothing more precise.
- **Before:**
  > The platform features real-time dashboards and boasts sub-second queries.
- **After:**
  > The platform has real-time dashboards and runs queries in under a second.
- **Rule:** R-36.

### Subjectless Fragments and Agentless Passives

- **The pattern:** sentences with the subject dropped or the actor hidden: "No configuration file needed." "The results are preserved automatically." "Support for nested queries was added."
- **Why it reads as AI:** the clipped no-subject form is a shape AI reaches for when compressing feature descriptions. The passive hides who does what.
- **Before:**
  > No dependencies required. The data is automatically synced.
- **After:**
  > The app has no dependencies. It syncs your data automatically.
- **Rule:** R-02.
- **Carve-out:** terse reference registers where the fragment is the correct form: README feature lists, changelog entries, parameter docs, commit subjects. A single deliberate fragment for emphasis is rhythm, not a tell.

### Template Phrases

- **The pattern:** slot-fill constructions that signal the sentence was generated, not written:
  - "a [adjective] step towards [adjective] AI infrastructure"
  - "a [adjective] step forward for [noun]"
  - "Whether you're [X] or [Y]" (false-breadth: means "everyone")
  - "I recently had the pleasure of [verb]-ing"
- **Why it reads as AI:** if a phrase has a blank where a noun or adjective could go and still sound the same, it is too generic.
- **Before:**
  > Whether you're a startup founder or an enterprise architect, this tool is for you.
- **After:**
  > [Pick the audience you are actually addressing. "Everyone" is not an audience.]
- **Rule:** R-36.

---

## Transition Phrases

Remove or rewrite these. They are mechanical connectors that AI uses to fake flow:

| Phrase | Fix |
|---|---|
| "Moreover" / "Furthermore" / "Additionally" | Restructure so the connection is obvious, or use "and", "also", "on top of that" |
| "In today's [X]" / "In an era where" | Cut or state specific context |
| "It's worth noting that" / "Notably" | Just state the fact |
| "Here's what's interesting" / "Here's what caught my eye" | Let the content signal its own importance |
| "In conclusion" / "In summary" / "To summarize" | Your conclusion should be obvious |
| "When it comes to" | Talk about the thing directly |
| "At the end of the day" | Cut |
| "That said" / "That being said" | Cut or use "but", "yet", "however" (do not overuse any one of them) |

---

## Word Replacement Table

Words organized into three tiers based on how reliably they signal AI-generated text. Match inflected forms: each entry covers the listed word and its morphological variants (adverb `-ly`, gerund/participle `-ing`, plural, comparative/superlative, verb conjugations) unless a variant carries a distinct legitimate meaning.

- **Tier 1:** Review every match. Strong candidates in their listed senses.
- **Tier 2:** Flag in clusters. Two or more in the same paragraph is a strong AI signal.
- **Tier 3:** Flag by density. Only flag when they make up a noticeable fraction of the text (roughly 3%+ of total words).

### Tier 1A — AI frequency markers

Words that appear far more often in machine text than in human writing. A cluster of these is evidence about how a passage was produced.

| Replace | With |
|---|---|
| delve / delve into | explore, dig into, look at |
| landscape (metaphor) | field, space, industry, world |
| tapestry | (describe the actual complexity) |
| realm | area, field, domain |
| paradigm | model, approach, framework |
| embark | start, begin |
| beacon (metaphor) | example, guide, source of hope |
| testament to | shows, proves, demonstrates |
| robust | strong, reliable, solid |
| comprehensive | thorough, complete, full |
| cutting-edge | latest, newest, advanced |
| leverage (verb) | use |
| pivotal | important, key, critical |
| underscores | highlights, shows |
| meticulous / meticulously | careful, detailed, precise |
| seamless / seamlessly | smooth, easy, without friction |
| game-changer / game-changing | describe what specifically changed and why it matters |
| watershed moment | turning point, shift (or describe what changed) |
| marking a pivotal moment | (state what happened) |
| the future looks bright | (cut — say something specific or nothing) |
| only time will tell | (cut — say something specific or nothing) |
| nestled | is located, sits, is in |
| vibrant | (describe what makes it active, or cut) |
| thriving | growing, active (or cite a number) |
| despite challenges… continues to thrive | (name the challenge and the response, or cut) |
| showcasing | showing, demonstrating (or cut the clause) |
| deep dive / dive into | look at, examine, explore |
| unpack / unpacking | explain, break down, walk through |
| bustling | busy, active (or cite what makes it busy) |
| intricate / intricacies | complex, detailed (or name the specific complexity) |
| complexities | (name the actual complexities, or use "problems" / "details") |
| ever-evolving | changing, growing (or describe how) |
| enduring | lasting, long-running (or cite how long) |
| daunting | hard, difficult, challenging |
| holistic / holistically | complete, full, whole (or describe what is included) |
| actionable | practical, useful, concrete |
| impactful | effective, significant (or describe the impact) |
| learnings | lessons, findings, takeaways |
| thought leader / thought leadership | expert, authority (or describe their actual contribution) |
| best practices | what works, proven methods, standard approach |
| at its core | (cut — just state the thing) |
| synergy / synergies | (describe the actual combined effect) |
| interplay | relationship, connection, interaction |
| keen (as intensifier) | interested, eager, enthusiastic (or cut) |
| genuinely / genuine (as intensifier) | (cut — just state the fact) |
| symphony (metaphor) | (describe the actual coordination or combination) |
| embrace (metaphor) | adopt, accept, use, switch to |
| load-bearing (metaphor) | essential, critical, necessary — or say what breaks if you remove it |
| hit differently / hits different | (say what specifically changed, or cut) |

### Tier 1B — Clarity edits

Wordiness and inflated formality. Replacing them is good writing regardless of who wrote the sentence. A 1B hit is **not** evidence of machine authorship.

| Replace | With |
|---|---|
| utilize | use |
| in order to | to |
| due to the fact that | because |
| serves as | is |
| features (verb) | has, includes |
| boasts | has |
| presents (inflated) | is, shows, gives |
| commence | start, begin |
| ascertain | find out, determine, learn |
| endeavor | effort, attempt, try |

### Tier 2 — Flag when 2+ appear in the same paragraph

These words are legitimate on their own. Two or more in the same paragraph is a strong AI signal.

| Replace | With |
|---|---|
| harness | use, take advantage of |
| navigate / navigating | work through, handle, deal with |
| foster | encourage, support, build |
| elevate | improve, raise, strengthen |
| unleash | release, enable, unlock |
| streamline | simplify, speed up |
| empower | enable, let, allow |
| bolster | support, strengthen, back up |
| spearhead | lead, drive, run |
| resonate / resonates with | connect with, appeal to, matter to |
| revolutionize | change, transform, reshape (or describe what changed) |
| facilitate / facilitates | enable, help, allow, run |
| underpin | support, form the basis of |
| nuanced | specific, subtle, detailed (or name the actual nuance) |
| crucial | important, key, necessary |
| multifaceted | (describe the actual facets, or cut) |
| ecosystem (metaphor) | system, community, network, market |
| myriad | many, numerous (or give a number) |
| plethora | many, a lot of (or give a number) |
| encompass | include, cover, span |
| catalyze | start, trigger, accelerate |
| reimagine | rethink, redesign, rebuild |
| galvanize | motivate, rally, push |
| augment | add to, expand, supplement |
| cultivate | build, develop, grow |
| illuminate | clarify, explain, show |
| elucidate | explain, clarify, spell out |
| juxtapose | compare, contrast, set side by side |
| paradigm-shifting | (describe what actually shifted) |
| transformative / transformation | (describe what changed and how) |
| cornerstone | foundation, basis, key part |
| paramount | most important, top priority |
| poised (to) | ready, set, about to |
| burgeoning | growing, emerging (or cite a number) |
| nascent | new, early-stage, emerging |
| quintessential | typical, classic, defining |
| overarching | main, central, broad |
| quietly | cut, or name the concrete contrast |
| deeply (significance collocations only: "deeply integrated", "deeply committed", "deeply rooted") | cut, or name what specifically runs deep |
| underpinning / underpinnings | basis, foundation, what supports |

### Tier 3 — Flag only at high density (~3%+ of total words)

Normal words. Only flag when the text is saturated with them.

| Word | What to do |
|---|---|
| significant / significantly | Replace some with specifics: numbers, comparisons, examples |
| innovative / innovation | Describe what is actually new |
| effective / effectively | Say how or cite a metric |
| dynamic / dynamics | Name the actual forces or changes |
| scalable / scalability | Describe what scales and to what |
| compelling | Say why it compels |
| unprecedented | Name the precedent it breaks (or cut) |
| exceptional / exceptionally | Cite what makes it an exception |
| remarkable / remarkably | Say what is worth remarking on |
| sophisticated | Describe the sophistication |
| instrumental | Say what role it played |
| world-class / state-of-the-art / best-in-class | Cite a benchmark or comparison |
| verbatim | Usually redundant with the verb; cut it. If the exactness marks a contrast, name it: byte-for-byte, word for word, unchanged |

### Tier 3 phrases — Flag at density or in clusters

Multi-word boilerplate. Flag at 2+ uses of the same phrase, **or** when three or more distinct phrases from this list appear in one piece.

| Phrase | What to do |
|---|---|
| emerging sector / emerging space / emerging category | Name the actual sector or what is emerging about it |
| the integration of (X with Y) | Describe what is being integrated and what changes for the user |
| the intersection of (X and Y) | Pick the specific overlap that matters or cut the framing |
| community-driven | Name what the community does. "Community-driven" alone is filler |
| long-term sustainability | Cite the time horizon and the constraint |
| user engagement | Name the action: clicks, comments, retention |
| decentralized compute | Specify the architecture or cut |
| designed for long-term [X] | Cut "designed for" — either it is or it is not. Then state the property |

---

## Hollow Intensifiers

Cut these when they only add emphasis. Just state the fact:

- `genuine` / `genuinely`
- `real` (as in "a real improvement")
- `truly`
- `quite frankly`
- `to be honest`
- `let's be clear`
- `it's worth noting that`
- `actually` (delete by default; keep only when it marks a specific correction or expectation gap: "we expected a cache hit; it was actually a miss")
- `worth reading` / `worth paying attention to` / `worth a look` / `worth exploring` — state why something matters only when the source supplies that reason

---

## What NOT to Flag

A clean human writer can hit several patterns above without any AI involvement. Before editing, sanity-check that you are not gutting legitimate prose. These are **not** reliable indicators on their own:

- **Perfect grammar and consistent style.** Many writers are professionals or have been edited. Polish does not equal AI.
- **Mixed casual and formal registers.** This often signals a real person, not a chatbot.
- **"Bland" or "robotic" prose.** AI prose has specific tells. Generic dryness without those tells is just dry writing.
- **Formal vocabulary.** AI overuses *specific* words (see Empty AI Vocabulary), not all fancy words. Do not flatten a precise word just because it sounds brainy.
- **Common transition words in isolation.** One "however" or "additionally" is not a tell. They count only when piled up.
- **Curly quotes alone.** macOS, Word, and most CMSes auto-curl by default. Curly quotes count only when stacked with other tells.
- **Em dashes alone.** Editors and journalists use them. An em dash is evidence only inside a cluster.
- **One short emphatic sentence.** Humans use clipped sentences to land a point. Flag staccato drama only when several fragments appear in a row.
- **Unsourced claims.** Most of the web is unsourced. Lack of citations proves nothing.
- **Secondhand text.** Do not rewrite phrases inside quotations, titles, proper names, or examples where the phrase is being discussed rather than used.

**Look for clusters, not isolated tells.** A single em dash means nothing. Em dashes plus rule of three plus "vibrant tapestry" plus a generic conclusion is a confession. This matches the core's own guidance: Part 1 is a diagnostic scan, not a ban list.

---

## Signs of Human Writing (preserve these)

Lean toward leaving the prose alone when you see these. They are evidence of a real person, and over-editing destroys what makes the copy sound human:

- **Specific, unusual, hard-to-fabricate detail.** A real address. A weird quote. LLMs round off specifics; humans hoard them.
- **Mixed feelings and unresolved tension.** "I think this is mostly good, but it bothers me." LLMs default to clean takes.
- **Dated, era-bound references.** Slang, memes, or in-jokes that map to a specific year and subculture.
- **Variety in sentence length.** Real writing alternates short and long. AI writing tends toward an even, mid-length cadence.
- **Genuine asides and self-corrections.** "(I keep wanting to say 'almost' here, but it really was certain.)"
- **Deliberate fragments, sentences starting with "And" or "But", comma splices for effect.** If the natural voice uses them, keep them.
- **Typos, contractions, and idiosyncratic capitalization** in casual registers (Slack, issue comments, DMs). Smoothing away the rough edges erases the fingerprint that marks the text as the author's.

---

## Voice Calibration (optional)

If the user provides a sample of their own writing, match it before rewriting:

1. Read the sample first. Note its sentence lengths, vocabulary, paragraph openings, punctuation, and recurring phrases.
2. Match those habits instead of merely deleting AI patterns. Do not upgrade casual words or regularize deliberate quirks.
3. The sample outranks this skill's style rules. If the sample uses em dashes, keep them at roughly the sample's frequency (R-02 still applies to any copy the user did not authorize; when the user's own voice uses them, the voice wins).

Without a sample, use the defaults above. Matching the author beats scrubbing the tell.

---

## Draft, Audit, Final

Run this loop before delivering copy:

1. **Draft.** Rewrite the text applying the patterns above. Check that it reads naturally aloud, varies sentence length, prefers specific detail and simple constructions, and keeps the appropriate register.
2. **Audit.** Ask two questions and answer them briefly: "What makes this obviously AI generated?" and "Does it state any fact, name, number, date, or citation that is not in the source?" A fabrication is a defect even when it sounds more human than the vague original.
3. **Final.** Revise to address both answers. Check for em and en dashes one last time (R-02). A hit means the draft is not done.

---

## Copywriting Skill Checklist

Run these alongside the core Delivery Gate when the task is copy work. Every line below must be true:

- [ ] No fabricated numbers, testimonials, names, dates, or claims; everything real or a labeled placeholder (R-17, R-18, R-36, R-38)
- [ ] Buzzwords from R-16 and the Empty AI Vocabulary list replaced with specific, evidenced language
- [ ] No em dashes in the output (R-02), unless the user's own sample voice uses them
- [ ] No excessive quotation marks: quotes only where they carry meaning (dialogue, real citations, titles), not as default emphasis (R-36)
- [ ] No all-caps emphasis clauses: emphasis written into the sentence, not shouted with caps (R-36)
- [ ] Every sentence names its actor: no actorless passive, no abstraction given a human verb, where a real subject was available (R-02, R-16)
- [ ] CTAs specific to the action, not generic templates (R-15)
- [ ] No AI-rhythm tells: no forced rule of three, no negative parallelism, no staccato drama, no aphorism formulas, no false ranges, no hedge-stacked predictions (R-36)
- [ ] No Tier 1A vocabulary clusters (delve, tapestry, realm, seamless, pivotal, etc.); no Tier 2 clusters (two or more in one paragraph); no Tier 3 saturation
- [ ] No chatbot openers/closers ("Certainly!", "I hope this helps!", "Let's dive in")
- [ ] No bare noun phrase bullet lists, hashtag stuffing, or inline-header lists
- [ ] No vague third-party validation or real/actual adjective inflation where no contrast is named
- [ ] Voice present: the copy has a real voice (the user's sample or a clearly chosen tone), not a sterile default (R-37)
- [ ] Read aloud: the copy sounds like a person wrote it, not like a model padded it
