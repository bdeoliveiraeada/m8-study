# Study M8

Study M8 is an academic prototype for adaptive practice across subjects. It groups exercises by topic, estimates a practice difficulty from recent answers, tracks strengths and areas to review, and lets students add notes or challenge a mark.

## Run on macOS

1. Install [Node.js 20 or newer](https://nodejs.org/) and [Ollama](https://ollama.com/download).
2. Double-click **Start M8 Study.command** in Finder. On first run it downloads the local vision model `qwen3-vl:4b-thinking` (about 3.3 GB) and starts M8 Study.
3. Keep the Terminal window open and visit the local address printed there, usually <http://127.0.0.1:4174>.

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

Progress and notes are stored in the browser's local storage. The prototype has no login or shared student accounts. Each group member runs the app and local model on their own computer.

## Project materials

The `materials/` folder contains the supplied exercise booklet, solution pages, past papers, and rendered exercise images used by the question bank. This repository is intended for private sharing with the project group; do not make it public without checking permission to redistribute the course materials.

See [AI_MARKING_SETUP.md](AI_MARKING_SETUP.md) and [PROJECT_BRIEF.md](PROJECT_BRIEF.md) for setup and project details.
