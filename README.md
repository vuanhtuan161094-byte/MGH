# MGH — Development baseline R5.1

Public project tooling; private game reference remains with the owner. No third-party game source or artwork is redistributed here. No upstream submodule or network download is required for local restoration.

## Run locally

Requires Python 3 and the exact owner-held ZIP named MHGH_Web_V4.0.zip (or its identical R5 Drive copy).
```sh
python tools/restore.py /path/to/MHGH_Web_V4.0.zip
python tools/play.py
```
Open http://127.0.0.1:8766/index.html. Edit local game/ files as authorized. The restore script refuses to overwrite existing work and verifies the full ZIP digest and archive layout. game/ and archives are excluded from Git; never force-add them. Preserve private changes in a separate authorized private workspace. Public development consists of independently authored or distribution-cleared code. Native XAPK remains private and is not required for this Web baseline.

## Evidence

- Source commit: 572f5938ee99b45c1d239b077daf757cf1fbe3b4
- Source ZIP: 109783781 bytes, SHA-256 41e8ce88cda7639f271d3781eb0963341116d9d8837c3a0970d0e1e56f1831b5
- Original source tree: 973acf19ab796a0c191fb3de139d698c86452d35
- Prior exact-source HTTP login smoke: PASS, Heoofgaia CI52884015610.
- R5.1 restore and launcher: newly authored, runtime verification pending.
- Public repo is not the full playable game by itself. No public deployment or main merge.
