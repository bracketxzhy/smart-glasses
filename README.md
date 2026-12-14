# Offline Smart Glasses · 离线智能眼镜

[Project website](https://bracketxzhy.github.io/smart-glasses/) · [Demos](https://bracketxzhy.github.io/smart-glasses/demo.html) · [Evaluation](https://bracketxzhy.github.io/smart-glasses/evaluation.html) · [Report (PDF)](docs/report/smart-glasses.pdf) · [Hardware slides](docs/slides/hardware/Offline-Smart-Glasses-Hardware.pdf)

Ask **“你好助手，前面是什么？”** (“What’s in front of me?”). A XIAO ESP32-S3 Sense streams images and audio over USB or Wi-Fi. A Windows PC or Raspberry Pi runs vision, Chinese speech recognition and speech synthesis locally. The assistant can look up enrolled people in SQLite or use a vision-language model for open-ended questions.

[![Prototype: camera and XIAO board mounted on the printed glasses frame](site/assets/images/glasses-prototype.jpg)](https://bracketxzhy.github.io/smart-glasses/hardware.html)

## Explore the repository · 项目导航

| Directory | Contents | Start here |
| --- | --- | --- |
| [host/](host/) | Python assistant, web console, database and tests | [Service](host/glasses/service.py) · [Vision](host/glasses/vision.py) · [Speech](host/glasses/speech.py) · [VLM](host/glasses/vlm.py) |
| [firmware/](firmware/) | XIAO capture and board checks | [Choose a sketch](firmware/xiao-esp32s3/README.md) · [USB](docs/guides/usb-capture.md) · [Wi-Fi](docs/guides/wireless-capture.md) |
| [site/](site/) | Bilingual static website and demos | [Homepage](site/index.html) · [Pages workflow](.github/workflows/pages.yml) |
| [docs/](docs/) | Guides, report, slides and design history | [User guide](docs/guides/usage.md) · [Pi setup](docs/guides/raspberry-pi-migration.md) · [Architecture diagrams](docs/figures/) |

## Windows 快速开始

首次安装需要 **Python 3.12 x64、PowerShell 和网络连接**。模型下载后可离线运行。示例配置使用电脑摄像头和麦克风，无需先连接眼镜。

从仓库根目录运行。已有配置和数据库时，以下命令会保留它们：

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

打开 [本地控制台](http://127.0.0.1:8765)，启动摄像头和语音，再说唤醒短语并提问。运行 `.\Stop-Glasses.ps1` 停止服务，关闭网页不会停止后台进程。

- **接入眼镜**：按 [USB](docs/guides/usb-capture.md) 或 [Wi-Fi](docs/guides/wireless-capture.md) 指南设置 `sensor_source` 和对应的 `expected_mac`。树莓派可通过 [SSH 转发](docs/guides/raspberry-pi-migration.md) 访问控制台。
- **登记人物**：先阅读[数据库接口](docs/guides/database-interface.md)和[人脸模型说明](docs/guides/face-model-selection.md)。只使用获得授权的资料。模型、配置、数据库、头像和离线部署包均留在本机。
- **从旧目录迁移**：运行脚本和配置的基准目录现在是 `host/`。先备份旧数据；需要时复制配置和已核对的资料，不要直接搬移虚拟环境或混用不同模型的特征缓存。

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
