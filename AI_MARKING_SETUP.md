# AI marking setup

M8 Study grades answers with a local Ollama model. No OpenAI API key, API credits, or npm packages are needed.

## Start the app on macOS

Double-click **Start M8 Study.command** in this folder. On the first run, it starts Ollama and downloads `qwen3-vl:4b-thinking` (about 3.3 GB) if the model is not already installed. Keep the Terminal window open while using M8 Study; it prints the local app address when ready.

If macOS blocks the file, control-click it in Finder and choose **Open**. If the model download is interrupted, double-click the launcher again to continue.

The app sends the exercise image, supplied worked-solution image when available, and submitted answer to Ollama on the same computer. The answer and images are not sent to OpenAI. Ollama runs the downloaded model locally. AI marks may be wrong, so students can inspect the worked solution, challenge a mark, and save notes.

## Optional model change

The default model is set in `server.mjs` as `qwen3-vl:4b-thinking`. To use another Ollama model, download it in Ollama and set the `OLLAMA_MODEL` environment variable before starting the server.
