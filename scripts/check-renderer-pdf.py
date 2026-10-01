from pathlib import Path
import json
import os
import pdfplumber
from PIL import Image, ImageDraw

root=Path(os.environ.get('REVIEW_DIRECTORY','docs/review/renderer-language-fix'))
images=root/'screenshots'
images.mkdir(parents=True,exist_ok=True)
pdf=Path(os.environ.get('REVIEW_PDF','output/pdf/藏易閣-臺南-V2.1-文字渲染修正版.pdf'))
with pdfplumber.open(pdf) as book:
    text='\n'.join(p.extract_text() or '' for p in book.pages)
    forbidden=['最需要掌握的是：','把重點放在這裡：','在這個階段，請先掌握：','放回今年的條件看：','留意：可能的壞處：']
    assert not [s for s in forbidden if s in text]
    assert all(str(y) in text for y in range(2026,2031))
    if os.environ.get('ACCEPTED_COPY_QA')=='1':
        compact=text.replace('\n','')
        assert '合作時真正要留意的，不是某一種生肖，而是會把火的壓力放大的人。對方可以行動快、有表達力、能帶動執行，但若長期只催促、只控制，或讓你持續消耗，就不適合深度合作。' in compact
        assert '完成一件能交付、能被看見的成果時，投入才更容易轉化成實際收入。' in compact
        assert '收入自然會跟上' not in compact
        assert '合作時要避開的，不是某一種生肖' not in compact
    if os.environ.get('FINAL_COPY_QA')=='1':
        compact=text.replace('\n','')
        assert compact.count('若當年已有較大的財務或生活規劃，容易因資金、條件或時程需要重新調整。')==1
        assert '對你來說，現在真正重要的不是繼續準備更多，而是把已經具備的能力做成實際成果。' in compact
        for label in ['【原文】','【藏易閣解讀】','【適用條件】']:
            assert compact.count(label)==2
    sheet=Image.new('RGB',(960,((len(book.pages)+3)//4)*365),'#cccccc')
    draw=ImageDraw.Draw(sheet)
    detail=[]
    for index,page in enumerate(book.pages):
        im=page.to_image(resolution=85).original
        thumbnail=im.copy()
        thumbnail.thumbnail((228,332))
        x=(index%4)*240+6;y=(index//4)*365+22
        sheet.paste(thumbnail,(x,y));draw.text((x,y-17),str(index+1),fill='black')
        page_text=page.extract_text() or ''
        if any(s in page_text for s in ['重大決定前','準備新計畫','收入與實際成果','你的五行能量分布','附錄｜大運時間表','【原文】','對你來說','2030 年','合作時真正要留意','投入才更容易']):
            im.save(images/f'pdf-page-{index+1}.png');detail.append(index+1)
    sheet.save(images/'pdf-contact-sheet.png')
    result={'pages':len(book.pages),'forbidden':[],'years':list(range(2026,2031)),'detailPages':detail,'deployed':False}
    (root/'pdf-qa.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    (root/'pdf-text.txt').write_text(text,encoding='utf8')
    print(json.dumps(result,ensure_ascii=False))
