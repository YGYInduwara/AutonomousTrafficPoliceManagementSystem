import re
from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches
from docx.oxml.ns import qn

src = Path('FINAL_THESIS_REPORT_60P_FINAL.md')
out = Path('FINAL_THESIS_REPORT_60P_FINAL_SUBMISSION.docx')
text = src.read_text(encoding='utf-8')
lines = text.splitlines()

doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(1.5)
sec.bottom_margin = Inches(1.0)
sec.left_margin = Inches(1.5)
sec.right_margin = Inches(1.0)

normal = doc.styles['Normal']
normal.font.name = 'Times New Roman'
normal._element.rPr.rFonts.set(qn('w:eastAsia'), 'Times New Roman')
normal.font.size = Pt(12)
normal.paragraph_format.line_spacing = 1.5
normal.paragraph_format.space_before = Pt(0)
normal.paragraph_format.space_after = Pt(0)

for sname in ['Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'List Bullet', 'List Number']:
    if sname in doc.styles:
        st = doc.styles[sname]
        st.font.name = 'Times New Roman'
        st._element.rPr.rFonts.set(qn('w:eastAsia'), 'Times New Roman')
        st.font.size = Pt(12)
        st.paragraph_format.line_spacing = 1.5
        st.paragraph_format.space_before = Pt(0)
        st.paragraph_format.space_after = Pt(0)

inline_re = re.compile(r'(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_)')

def add_inline(par, txt):
    if not txt:
        return
    pos = 0
    for m in inline_re.finditer(txt):
        if m.start() > pos:
            par.add_run(txt[pos:m.start()])
        tok = m.group(0)
        core = tok[2:-2] if (tok.startswith('**') or tok.startswith('__')) else tok[1:-1]
        run = par.add_run(core)
        if tok.startswith('**') or tok.startswith('__'):
            run.bold = True
        else:
            run.italic = True
        pos = m.end()
    if pos < len(txt):
        par.add_run(txt[pos:])

blocks = []
buf = []

def flush_buf():
    global buf
    if buf:
        joined = ' '.join(s.strip() for s in buf if s.strip())
        if joined:
            blocks.append(('p', joined))
    buf = []

for line in lines:
    raw = line.rstrip()
    if not raw.strip():
        flush_buf()
        continue

    hm = re.match(r'^(#{1,6})\s+(.+?)\s*$', raw)
    if hm:
        flush_buf()
        lvl = len(hm.group(1))
        txt = hm.group(2).strip()
        blocks.append(('h', lvl, txt))
        continue

    om = re.match(r'^\s*\d+\.\s+(.+)$', raw)
    if om:
        flush_buf()
        blocks.append(('ol', om.group(1).strip()))
        continue

    um = re.match(r'^\s*[-*+]\s+(.+)$', raw)
    if um:
        flush_buf()
        blocks.append(('ul', um.group(1).strip()))
        continue

    if re.match(r'^\s*---+\s*$', raw):
        flush_buf()
        continue

    buf.append(raw)
flush_buf()

added_any = False
for b in blocks:
    kind = b[0]
    if kind == 'h':
        _, lvl, txt = b
        if re.match(r'^(chapter|appendix)\b', txt, re.IGNORECASE) and added_any:
            doc.add_page_break()
        style = {1:'Heading 1',2:'Heading 1',3:'Heading 2',4:'Heading 3',5:'Heading 4',6:'Heading 4'}.get(lvl, 'Heading 2')
        p = doc.add_paragraph(style=style)
        add_inline(p, txt)
        added_any = True
    elif kind == 'ol':
        p = doc.add_paragraph(style='List Number')
        add_inline(p, b[1])
        if p.text.strip():
            added_any = True
    elif kind == 'ul':
        p = doc.add_paragraph(style='List Bullet')
        add_inline(p, b[1])
        if p.text.strip():
            added_any = True
    else:
        txt = b[1].strip()
        if not txt:
            continue
        p = doc.add_paragraph(style='Normal')
        add_inline(p, txt)
        if p.text.strip():
            added_any = True

# remove accidental empties
for p in list(doc.paragraphs):
    if not p.text.strip() and not p.runs:
        p._element.getparent().remove(p._element)

out.unlink(missing_ok=True)
doc.save(out)
print(f'WROTE_DOCX={out.resolve()}')
