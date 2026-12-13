# Marain media and capture notes

The [curriculum catalog](../../packages/curriculum/src/visuals.ts) identifies each tool, what happened on screen, and the relevant product page or documentation. The [media directory](../../packages/curriculum/public/media) contains the 60 WebP screenshots and 52 silent MP4 screen recordings shared by the three apps. The captures were collected on 13 December 2026. Product versions, pricing, model responses and usage counters can change.

## How the examples were recorded

Playwright drove Chromium in clean profiles, entered example inputs, captured screenshots and recorded the running programs. The shell sessions used [ttyd](https://github.com/tsl0922/ttyd) 1.7.7, a browser terminal connected to Bash with an isolated home directory. The recordings show the programs’ own output. Test data and project files were created for these lessons. All playback uses local media. The optional links under each example lead to a tool, documentation or a fact-check.

| Examples | What was captured |
| --- | --- |
| Claude Code, workspace trust, permissions, commands | The installed Claude Code 2.1.346 in a disposable Git project. The [CLI recording](../../packages/curriculum/public/media/claude-code.mp4) launches the program and types a request. It ends before submission. The compaction example shows command discovery. The permissions example shows the project's actual Deny rules. |
| MCP | Claude Code adds the official [filesystem server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem) with access to the working directory, then checks the connection. |
| Terminal, Git, environment variables, backup and errors | Bash, Git, Node.js, bat and zip operate on temporary files. The Git recordings show one change to the button color. The error recording runs a script containing a misspelled variable. |
| HTML, CSS, JavaScript, product brief and MVP | A working bill splitter in Chromium and its project files. The calculator divides the entered total by the group size. |
| State, storage and first visit | [TodoMVC](https://todomvc.com/examples/javascript-es6/dist/) and separate local Marain browser profiles. A bookmark survives a reload in the first profile. The second profile starts empty. |
| Training and weights | [TensorFlow Playground](https://playground.tensorflow.org/) during training and on hover over a connection. The Python example fits and queries a scikit-learn decision tree on four page counts. |
| Tokens and IDs | [Xenova’s Tokenizer Playground](https://huggingface.co/spaces/Xenova/the-tokenizer-playground) in its GPT-4 tokenizer setting. The separate local API recording uses Qwen, which produces different IDs for the same text. |
| Language, context, tools and approvals | [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/main) Q4_K_M with llama.cpp build 13171 and its Llama Chat interface. The time and runtime tools were invoked in disposable browser sessions. The local model command runs the same weights in [Ollama](https://docs.ollama.com/cli). |
| Hallucination and verification | Qwen gave the wrong winner for the 1968 literature prize. The caption corrects the answer using the [Nobel Prize record](https://www.nobelprize.org/prizes/literature/1968/summary/). The lookup recording queries the [Nobel Prize API](https://api.nobelprize.org/2.1/nobelPrize/lit/1968). |
| Multimodal input | [SmolVLM 256M Instruct](https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF) Q8_0 with its vision projector answers a question about the desk photograph credited below. |
| APIs, keys and limits | curl calls local llama.cpp servers and the [GitHub rate limit API](https://docs.github.com/en/rest/rate-limit/rate-limit). The key examples use two temporary keys recognized by a local server. Unsetting one variable removes it from that shell only. |
| Pricing, credits, model tiers and downloads | Screenshots of [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Hugging Face billing](https://huggingface.co/docs/inference-providers/pricing), the [Ollama model list](https://ollama.com/library/qwen2.5) and Qwen’s model repository. Check the source for current prices. |
| Deployment and server responses | curl reads the published Marain page and, in a separate recording, requests HTML and curriculum data from the local server. |

### Reproducing the model measurements

Start llama.cpp with the Qwen weights above and use its local completion endpoint. The terminal views show Python formatting the returned log probabilities and comparing sampled tokens. These measurements depend on the weights, tokenizer, sampling settings and runtime.

```python
import math
import requests

def completion(temperature, seed=0):
    response = requests.post("http://127.0.0.1:18942/completion", json={
        "prompt": "Peanut butter and", "n_predict": 1, "n_probs": 5,
        "temperature": temperature, "seed": seed,
    }, timeout=30)
    response.raise_for_status()
    return response.json()

for item in completion(0)["completion_probabilities"][0]["top_logprobs"]:
    print(item["token"], format(math.exp(item["logprob"]), ".1%"))

for temperature in (0, 1):
    print(temperature, [completion(temperature, seed)["content"] for seed in range(4)])
```

## Photography and third-party credits

- [Christopher Gower’s desk photograph](https://unsplash.com/photos/a-macbook-with-lines-of-code-on-its-screen-on-a-busy-desk-m_HRfLhgABo), published under the [Unsplash License](https://unsplash.com/license), appears on the course cover, the social preview and in the vision model example.
- The Device Mode screenshot comes from [Chrome for Developers](https://developer.chrome.com/docs/devtools/device-mode), Google, [original screenshot](https://developer.chrome.com/static/docs/devtools/device-mode/image/the-device-toolbar-ffe4a87bfd6fc.png), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was cropped to the toolbar and upper viewport, resized and converted to WebP.
- Product names, interfaces and marks belong to their respective owners. The repository’s MIT license covers Marain's own code.

## Updating an example

Record in a clean profile with disposable files and no personal credentials. Inspect the entire recording for sensitive information, failed loads and unrelated windows. Keep the interface and outputs intact. Use a frame or screenshot from the real program as the poster. Export a 1280 × 640 lossless WebP and, where useful, a silent 2:1 H.264 MP4 with YUV 4:2:0 and fast start. Record the rounded duration in seconds, source, reference and accessible description in the catalog.

Run the following from the repository root.

```sh
npm run build:curriculum
npm run sync:curriculum
npm run test:curriculum
npm run test:web
```

Open `#phrasebook/claude-code` to check a recording, image enlargement and the source link. Repeat the playback check offline after the cache finishes installing.
