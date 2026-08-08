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
| **Valence** | Pleasant ↔ unpleasant | Coral (sorrow) → cream (neutral) → spring green (joy) |
| **Arousal** | Calm ↔ excited | Vertical intensity of the thread |

The finished dataset lives at [`data/midsummer.csv`](data/midsummer.csv), with one row per line:

```text
play, play_title, act, scene, player, line_number, line_text, valence, arousal
```

### 3. Draw the wood

[`assets/js/sketch.js`](assets/js/sketch.js) loads that CSV in p5.js and draws four horizontal emotional threads across the play’s timeline.

- **X-axis** — chronological order of lines (acts and scenes marked below)
- **Y-axis** — one lane per lover; bends follow that line’s score
- **Color** — valence (or arousal, when “intensity” is selected)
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
│   └── icons/flower-cursor.svg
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
| Feeling / intensity | Switches the mapped dimension between valence and arousal |
| Follow a lover | Isolates one character’s path |
| Scrub the timeline | Rewinds or advances through the play |
| Space / play button | Animates the journey from start to end |
| Click a thread | Pins that lover as the active filter |
| Esc | Returns to all lovers |

---

## Sources

- Shakespeare lines: [Shakespeare for NLP — 91k tagged lines (Kaggle)](https://www.kaggle.com/datasets/ismailalshofi/shakespeare-for-nlp-91k-tagged-lines)
- Emotion lexicon: [NRC VAD Lexicon v2: Norms for Valence, Arousal, and Dominance for over 55k English Terms](https://www.researchgate.net/publication/390354388_NRC_VAD_Lexicon_v2_Norms_for_Valence_Arousal_and_Dominance_for_over_55k_English_Terms) (Saif M. Mohammad)
- Drawing: [p5.js](https://p5js.org/)
