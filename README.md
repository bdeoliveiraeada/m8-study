# Study M8

Study M8 is an academic prototype for adaptive practice across subjects. It groups exercises by topic, estimates a practice difficulty from recent answers, tracks strengths and areas to review, and lets students add notes or challenge a mark.

## Run on macOS

1. Install [Node.js 20 or newer](https://nodejs.org/) and [Ollama](https://ollama.com/download).
2. Double-click **Start M8 Study.command** in Finder. On first run it downloads the local vision model `qwen3-vl:4b-thinking` (about 3.3 GB) and starts M8 Study.
3. Keep the Terminal window open and visit the local address printed there, usually <http://127.0.0.1:4174>.

For a temporary teacher demo link, first start M8 as above, then double-click **Share M8 Study with EADA.command**. It creates an email-restricted link while the app is running. See [AUTH_AND_PUBLISHING.md](AUTH_AND_PUBLISHING.md) for setup and limitations.

If macOS blocks the launcher, control-click it in Finder and choose **Open**.

## Run from a terminal

Install Node.js and Ollama, make sure Ollama is running, then run:

```sh
ollama pull qwen3-vl:4b-thinking
npm start
```

Open <http://127.0.0.1:4174>. Keep Ollama and the M8 server running while you use the app.

## How marking works

The local Node server sends the exercise image, the solution image when available, and the student's answer to Ollama on the same computer. No OpenAI API key or API credits are needed. The model can make mistakes; students can check the worked solution, challenge a result, and keep a note. Corrections update the student's progress record but do not retrain the model.

Progress and notes are saved locally. EADA email-link login and per-student cloud sync are wired to the group's Supabase project, but require the SQL migration, the Before User Created Auth hook, and the public anon/publishable key in `supabase-config.js` before they can be used. AI marking still uses Ollama on the same computer.

See [AUTH_AND_PUBLISHING.md](AUTH_AND_PUBLISHING.md) for the account setup and publishing limitations.

## Project materials

The `materials/` folder contains the supplied exercise booklet, solution pages, past papers, and rendered exercise images used by the question bank. This repository is intended for private sharing with the project group; do not make it public without checking permission to redistribute the course materials.

See [AI_MARKING_SETUP.md](AI_MARKING_SETUP.md) and [PROJECT_BRIEF.md](PROJECT_BRIEF.md) for setup and project details.
