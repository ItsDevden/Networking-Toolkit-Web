from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'Source'
(src/'app.js').write_text(''.join(x.read_text() for x in sorted((src/'modules').glob('*.js'))))
