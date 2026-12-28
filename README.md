# Recitini

English | [简体中文](README.zh-CN.md)

Recitini is a memorization tool we're designing for Cosmo Hacks. We want you to be able to practice on your phone, starting with putting paragraphs in order and working up to reciting the entire passage from memory.

> **Project status** — We've completed the initial product and algorithm design. The app hasn't been released yet. The features below are planned.

## Why we're building it

You have a speech tomorrow. You've read it ten times. You know what every word means. Then you put the page down and can't remember how the second paragraph starts.

We've all been there with classical Chinese poetry and prose, speeches in English and lines for a play. Vocabulary apps only get you so far. Hiding the entire passage from the start feels like taking a test. We wanted a way to learn long passages gradually, even if we only have a few minutes between classes to practice one paragraph on a phone.

---

## How to memorize a passage with Recitini

- **Bring your own text and adjust the sentence breaks.**  
  Paste a textbook passage, a poem, a speech or a short text in another language. Recitini will handle Chinese, English and a mix of both, with special care for abbreviations like `Mr.` and `U.S.A.` and line breaks in poetry. If a sentence break looks off, tap to split or merge sentences.

- **Learn in four steps.**
  1. **Order the paragraphs.** Put the shuffled paragraphs back in order to get a feel for the structure of the passage.
  2. **Order the sentences.** Rebuild each paragraph and practice how one sentence leads into the next.
  3. **Fill in the blanks.** Recitini favors key phrases, main verbs and transitions over common words like 的, 地, 得, *the* and *is*.
  4. **Recall the whole paragraph.** As you get more comfortable, the cues gradually disappear until you can recite the paragraph from memory.

- **Spend more time on the parts that trip you up.**  
  If you keep forgetting a transition in the second paragraph of your speech, you'll see it as a blank more often. Getting it right five times in a row today can reduce repetition. To qualify for occasional spot checks, you'll also need to type it from memory on a later day. You can mark a word, sentence or paragraph for extra practice or exclude it from automatic blanks.

- **Keep practice simple.**  
  Recitini ignores punctuation, capitalization and extra spaces, so a missing comma won't cost you a correct answer. On your phone, you can tap word tiles instead of typing. We also plan to offer voice input in supported browsers. If you're stuck, tap **I forgot** to reveal the answer without having to enter a wrong guess. You can pause, save and exit at any point, then pick up where you left off.

- **Track each paragraph with a heat map and spaced reviews.**  
  Recitini schedules reviews for each paragraph at Leitner-style intervals of 1, 3, 7, 14 and 30 days. A red, yellow and green heat map on the home page lets you spot weak paragraphs and jump straight into practice. Choose 3, 5, 10 or 15 minutes, or leave the session open-ended. You can focus on specific paragraphs and finish the current question even if time runs out. The statistics page shows practice accuracy and independent recall on a later day separately.

- **Meet Tini, our pixel mascot.**  
  Tini blinks in the corner, cheers when you get an answer right, peeks over when you ask for a hint and dozes off if you stay idle too long. We just wanted to make memorizing a little more fun.

- **Switch languages and practice on your phone.**  
  Switch between Simplified Chinese and English without changing the language of the passage. The mobile-first layout supports adding Recitini to your home screen as a progressive web app (PWA).

---

## Self-hosting

Recitini is designed for one person per instance. The planned Docker Compose setup starts with an empty library and stores your texts and progress in SQLite on a persistent volume. You can pick up where you left off on any device that can reach your server.

There are no built-in accounts. For remote access, protect both the web app and API with a private network or an authenticated reverse proxy. We'll publish setup, backup and restore instructions once we've tested them.

---

## Planned stack and layout

- **Web:** TypeScript, React, Vite and PWA support
- **Self-hosted backend:** Node.js API and SQLite
- **Optional voice input:** Web Speech API

```text
apps/web/             # React + Vite UI, practice engine, mascot and PWA
apps/api/             # Node.js API, SQLite persistence and automatic backups
packages/contracts/   # Shared data types and API contracts
packages/review/      # Shared paragraph review scheduling
deploy/               # Docker Compose configuration
```

## AI disclosure

We planned the product and designed the learning algorithm for Cosmo Hacks. Our team defined the requirements, designed the practice flow and sketched the interface. We used Codex to organize the development plan, research learning algorithms, check edge cases and help revise the documentation.

During development, we plan to use AI to generate and revise code. Our team will design the interface and artwork, define tasks, review changes and test the app. We'll update this disclosure before submission to reflect how we actually used AI.

## License

The project code is licensed under the [GNU AGPLv3](https://github.com/FenChen0211/recitini/blob/main/LICENSE).
