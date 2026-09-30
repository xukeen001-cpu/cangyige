import json
from pathlib import Path
import pdfplumber

root = Path(__file__).resolve().parent.parent
pdf = root / 'output/pdf/藏易閣-臺南-V2.1-驗收命書.pdf'
with pdfplumber.open(pdf) as document:
    texts = [p.extract_text() or '' for p in document.pages]
    text = '\n'.join(texts)
    forbidden = ['相同的重點仍適用', '詳見', '整體不是突然暴起']
    assert not any(term in text for term in forbidden)
    energy = [(i, p) for i, p in enumerate(document.pages) if len(p.rects) == 10]
    assert len(energy) == 1
    index, page = energy[0]
    assert '你的五行能量分布' in texts[index]
    for label in ['木 弱','火 偏強','土 強','金 中等','水 弱']:
        assert label in texts[index], label
    assert '1／5' not in texts[index]
    for year in range(2026,2031):
        assert f'{year} 年最值得做的一件事' in text
        assert f'{year} 年最需要避免的一件事' in text
    assert '2026-09-30' in text and '2027-09-29' in text
    result = {'pages':len(document.pages),'elementChartPage':index+1,'coloredBars':5,'headingWithChart':True,'forbiddenPhraseOccurrences':0,'yearsIndependent':True,'rollingWindow':'2026-09-30 / 2027-09-29','pdfBytes':pdf.stat().st_size}
    (root/'docs/review/bazi-report-v2/v2.1/PDF_QA.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(result,ensure_ascii=False))
