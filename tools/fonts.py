"""Optional type subsetting. Run from any folder with fontTools and Brotli."""
from pathlib import Path
import sys

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / 'local/fontlib'))
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = project / 'docs'
for src, name in [('sans', 'harbor'), ('noto', 'reader')]:
    patterns = ['*.html', '*.js', 'library.json']
    if src == 'noto':
        patterns.append('posts/*.md')
    text = ''.join(f.read_text(encoding='utf-8') for ext in patterns for f in root.glob(ext))
    font = TTFont(project / 'local/fonts' / (src + '.ttf'), recalcTimestamp=False)
    target = root / 'assets' / (name + '.woff2')
    opts = subset.Options()
    opts.hinting = False
    sub = subset.Subsetter(options=opts)
    # Rebuilding for a new album must not shrink the site's existing repertoire.
    if target.is_file():
        with TTFont(target) as current:
            sub.populate(unicodes=current.getBestCmap().keys())
    sub.populate(text=text + '“”1234567890。！《》.,「」；？')
    sub.subset(font)
    if src == 'noto':
        instantiateVariableFont(font, {'wght': 470}, inplace=True)
    font.flavor = 'woff2'
    font.save(target)
