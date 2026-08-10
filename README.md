# The Lovers in the Wood

An interactive p5.js visualization of emotional drift across *A Midsummer Night’s Dream*, following Hermia, Lysander, Demetrius, and Helena from line to line.

Each thread maps spoken language onto **valence** (sorrow ↔ joy) and **arousal** (calm ↔ intensity), scored with the [NRC VAD Lexicon v2](https://www.researchgate.net/publication/390354388_NRC_VAD_Lexicon_v2_Norms_for_Valence_Arousal_and_Dominance_for_over_55k_English_Terms).

**Live demo:** [https://annapcorrea.github.io/lovers/](https://annapcorrea.github.io/lovers/)

---

## From notebook to visualization

```text
Kaggle Shakespeare corpus
        ↓
  research/thelovers.ipynb
        ↓
  NRC-VAD sentiment scoring
        ↓
  data/midsummer.csv
        ↓
  assets/js/sketch.js (p5.js)
        ↓
  index.html in the browser
```

### 1. Collect the lines

[`research/thelovers.ipynb`](research/thelovers.ipynb) starts with the Kaggle dataset [*Shakespeare for NLP — 91k tagged lines*](https://www.kaggle.com/datasets/ismailalshofi/shakespeare-for-nlp-91k-tagged-lines): ~91k tagged lines across the canon.

With pandas it:

1. Loads `shakespeare_lines.csv`
2. Keeps only `a-midsummer-nights-dream`
3. Filters to the four lovers: `HERMIA`, `LYSANDER`, `DEMETRIUS`, `HELENA`
4. Exports the cleaned table as `midsummer.csv`

### 2. Score emotion

Each line is scored against [`research/NRC-VAD-Lexicon-v2.1.txt`](research/NRC-VAD-Lexicon-v2.1.txt) ([NRC VAD Lexicon v2](https://www.researchgate.net/publication/390354388_NRC_VAD_Lexicon_v2_Norms_for_Valence_Arousal_and_Dominance_for_over_55k_English_Terms) by Saif M. Mohammad).

For every spoken line:

- Tokenize the text
- Look up matching lexicon terms
- Average their **valence** and **arousal** scores

| Score | Meaning | In the viz |
| --- | --- | --- |
| **Valence** | Pleasant ↔ unpleasant | Step height + color by act |
| **Arousal** | Calm ↔ excited | Tick marks along each step |

The finished dataset lives at [`data/midsummer.csv`](data/midsummer.csv), with one row per line:

```text
play, play_title, act, scene, player, line_number, line_text, valence, arousal
```

### 3. Draw the wood

[`assets/js/sketch.js`](assets/js/sketch.js) loads that CSV in p5.js and draws four horizontal emotional threads across the play’s timeline.

- **Faint trail** — every spoken line’s valence (the raw series)
- **Stepped arcs** — act-level mean valence (μ), with color from sorrow → joy
- **Soft bands** — within-act spread (σ) around each mean
- **Ticks** — mean arousal / intensity for that act
- **Labels** — rule-based from μ, arousal, and act-to-act Δ (*descent*, *ardor*, *ascent*…)
- **Spell band** — Acts II.ii–III.ii highlighted as *under the flower’s spell*

The page chrome ([`index.html`](index.html) + [`assets/css/style.css`](assets/css/style.css)) wraps the sketch in a midsummer forest UI: quote panel, filters, and playhead.

---

## Project structure

```text
the lovers/
├── index.html                 # Entry page
├── assets/
│   ├── css/style.css          # Forest UI
│   ├── js/sketch.js           # p5.js visualization
│   ├── icons/cursor.png
│   └── images/back-klimt.jpg
├── data/
│   └── midsummer.csv          # Scored lines for the four lovers
└── research/
    ├── thelovers.ipynb        # Data prep notebook
    └── NRC-VAD-Lexicon-v2.1.txt
```

---

## Run locally

Because the sketch loads CSV over HTTP, open it through a local server (not as a bare `file://` page):

```bash
cd "the lovers"
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

---

## How to explore

| Action | What it does |
| --- | --- |
| Hover a thread | Shows the spoken line, speaker, and scores |
| Story chapters | Jump to Athens, the flower, the quarrel, or dawn |
| Follow a lover | Isolates one path and swaps in character-specific findings |
| Scrub the timeline | Rewinds or advances; the insight panel tracks the chapter |
| Space / play button | Animates the journey from start to end |
| Click a thread | Pins that lover as the active filter |
| Esc | Returns to all lovers |

The insight panel surfaces patterns computed from the CSV—for example, that III.ii is the emotional floor, that every lover cools under the flower, and that only Demetrius ends happier than he began.

---

## Sources

- Shakespeare lines: [Shakespeare for NLP — 91k tagged lines (Kaggle)](https://www.kaggle.com/datasets/ismailalshofi/shakespeare-for-nlp-91k-tagged-lines)
- Emotion lexicon: [NRC VAD Lexicon v2: Norms for Valence, Arousal, and Dominance for over 55k English Terms](https://www.researchgate.net/publication/390354388_NRC_VAD_Lexicon_v2_Norms_for_Valence_Arousal_and_Dominance_for_over_55k_English_Terms) (Saif M. Mohammad)
- Background painting: Gustav Klimt
- Drawing: [p5.js](https://p5js.org/)
