# Offline Smart Glasses

[Project website](https://bracketxzhy.github.io/smart-glasses/) · [Demos](https://bracketxzhy.github.io/smart-glasses/demo.html) · [Evaluation](https://bracketxzhy.github.io/smart-glasses/evaluation.html) · [Report (PDF)](docs/report/smart-glasses.pdf) · [Hardware slides](docs/slides/hardware/Offline-Smart-Glasses-Hardware.pdf)

Ask in Mandarin what’s in front of you, and the glasses describe what the camera sees. The assistant can also recognize people you’ve enrolled, look up their profiles in SQLite, and answer open-ended questions using a vision-language model.

A XIAO ESP32-S3 Sense on the frame streams images and audio over USB or Wi-Fi to a Windows PC or Raspberry Pi. The host runs computer vision, Mandarin speech recognition, and speech synthesis locally.

[![Prototype: camera and XIAO board mounted on the printed glasses frame](site/assets/images/glasses-prototype.jpg)](https://bracketxzhy.github.io/smart-glasses/hardware.html)

## Explore the repository

| Directory | Contents | Start here |
| --- | --- | --- |
| [host/](host/) | Python assistant, web console, database and tests | [Service](host/glasses/service.py) · [Vision](host/glasses/vision.py) · [Speech](host/glasses/speech.py) · [VLM](host/glasses/vlm.py) |
| [firmware/](firmware/) | XIAO capture and board checks | [Choose a sketch](firmware/xiao-esp32s3/README.md) · [USB](docs/guides/usb-capture.md) · [Wi-Fi](docs/guides/wireless-capture.md) |
| [site/](site/) | Bilingual static website and demos | [Homepage](site/index.html) · [Pages workflow](.github/workflows/pages.yml) |
| [docs/](docs/) | Guides, report, slides and design history | [User guide](docs/guides/usage.md) · [Pi setup](docs/guides/raspberry-pi-migration.md) · [Architecture diagrams](docs/figures/) |

## Windows quick start

You can try the assistant with your PC’s camera and microphone before connecting the glasses. You’ll need **64-bit Python 3.12**, **PowerShell**, and an internet connection to download dependencies and models. After setup, the assistant can run offline.

Run these commands from the repository root. They preserve your existing configuration and database:

```powershell
Set-Location host
if (!(Test-Path config.app.json)) { Copy-Item config.app.example.json config.app.json }
New-Item -ItemType Directory -Force database/images | Out-Null
.\scripts\bootstrap.ps1
if (!(Test-Path database/smart_glasses.db)) {
    .\.ai-env\Scripts\python.exe -c "import sqlite3, pathlib; db = sqlite3.connect('database/smart_glasses.db'); db.executescript(pathlib.Path('database/schema.sql').read_text(encoding='utf-8')); db.close()"
}
.\Start-Glasses.ps1
```

Open the [local console](http://127.0.0.1:8765) and enable the camera and voice input. Say the wake phrase defined in `config.app.json` under `wake_phrase`, then ask a question in Mandarin.

To stop the assistant, run `.\Stop-Glasses.ps1` from `host/`. Closing the browser tab leaves the service running.

- **Connect the glasses.** Follow the [USB](docs/guides/usb-capture.md) or [Wi-Fi](docs/guides/wireless-capture.md) guide to set `sensor_source` and the corresponding `expected_mac`. On a Raspberry Pi, use [SSH port forwarding](docs/guides/raspberry-pi-migration.md) to access the console from your computer.
- **Enroll people.** Read the [database guide](docs/guides/database-interface.md) and [face model notes](docs/guides/face-model-selection.md) first. Use only portraits and profile data you have permission to use. Keep models, local settings, databases, portraits, and offline deployment bundles out of version control.
- **Migrate an existing installation.** Back up your data before moving any files. Scripts and configuration now live under `host/`. Copy only the settings and data you need, then recreate the virtual environment. Do not reuse cached face embeddings across models.

## Development

Run the default tests from the repository root after bootstrap. They do not require a board or a running model server. See the [test guide](docs/guides/usage.md) for opt-in model tests and benchmarks.

```powershell
.\host\.ai-env\Scripts\python.exe -m pytest -q
```

Preview the public site at <http://127.0.0.1:8000/>. Only `site/` is deployed to GitHub Pages. The assistant console is a separate local service.

```powershell
py -3.12 -m http.server 8000 --bind 127.0.0.1 --directory site
```

## Project materials

- [Final report](docs/report/smart-glasses.pdf) · [LaTeX source](docs/report/main.tex) — compile `main.tex` with pdfLaTeX twice from `docs/report/`. For Overleaf, zip the contents of that folder with `main.tex` at the archive root.
- [Hardware slides](docs/slides/hardware/) · [Architecture slides](docs/slides/architecture.pptx) · [Editable diagrams](docs/figures/)
- [Archived plans and test notes](docs/archive/) describe earlier prototypes. Use [the guides](docs/guides/) for current paths and setup.
