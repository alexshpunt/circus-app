"""Synthetic Office files of the example project. Usage: documents.py FOLDER"""
import sys
from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import DataBarRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor as Color
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Cm as PCm, Pt as PPt

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
FACE = 'Segoe UI'


def shade(cell, color):
    fill = OxmlElement('w:shd')
    fill.set(qn('w:val'), 'clear')
    fill.set(qn('w:fill'), color)
    cell._tc.get_or_add_tcPr().append(fill)


def agreement():
    doc = Document()
    section = doc.sections[0]
    section.page_width, section.page_height = Cm(21), Cm(29.7)
    section.left_margin = section.right_margin = Cm(2.4)
    style = doc.styles['Normal']
    style.font.name, style.font.size = FACE, Pt(10.5)
    for name in ('Title', 'Heading 1'):
        fonts = doc.styles[name].element.rPr.rFonts
        for key in list(fonts.attrib):
            del fonts.attrib[key]
        doc.styles[name].font.name = FACE
    style.paragraph_format.space_after = Pt(8)
    head = section.header.paragraphs[0]
    head.text = 'Northwind Payments\tDraft 3\t14 December 2026'
    foot = section.footer.paragraphs[0]
    foot.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = foot.add_run('Page ')
    for kind, text in (('begin', None), (None, 'PAGE'), ('end', None)):
        part = OxmlElement('w:fldChar' if kind else 'w:instrText')
        if kind:
            part.set(qn('w:fldCharType'), kind)
        else:
            part.text = text
        run._r.append(part)
    doc.add_heading('Payment provider agreement', 0)
    intro = doc.add_paragraph('This agreement is between ')
    intro.add_run('Northwind Payments').bold = True
    intro.add_run(' (the provider) and ')
    intro.add_run('Lantern Goods').bold = True
    intro.add_run(' (the shop). It covers card payments in the online shop from 1 February 2027.')
    doc.add_heading('1. Charges', 1)
    doc.add_paragraph('The provider charges a card once for each order. A repeated request with the same '
                      'idempotency key returns the first result and does not charge the card again.')
    doc.add_paragraph('The provider keeps each key for 24 hours.', style='List Bullet')
    doc.add_paragraph('A key belongs to one order and one amount.', style='List Bullet')
    late = doc.add_paragraph(style='List Bullet')
    late.add_run('A request with a known key and another amount is refused with ')
    late.add_run('409 Conflict').italic = True
    late.add_run('.')
    doc.add_heading('2. Fees', 1)
    doc.add_paragraph('The shop pays these fees for successful payments. Refused payments are free.')
    table = doc.add_table(rows=1, cols=4)
    table.style = 'Table Grid'
    rows = [('Payment', 'Share', 'Fixed fee', 'Paid out'), ('European cards', '1.4%', '€0.25', 'Next day'),
            ('Other cards', '2.9%', '€0.25', 'After 3 days'), ('Bank transfer', '0.8%', '€0.10', 'Next day'),
            ('Refund', '–', '€0.15', 'After 5 days')]
    for index, row in enumerate(rows):
        cells = table.rows[0].cells if not index else table.add_row().cells
        for cell, text in zip(cells, row):
            cell.text = text
            if not index:
                shade(cell, '1F4E79')
                cell.paragraphs[0].runs[0].font.color.rgb = RGBColor(255, 255, 255)
                cell.paragraphs[0].runs[0].bold = True
    doc.add_paragraph()
    doc.add_heading('3. Availability', 1)
    doc.add_paragraph('The payment service is available 99.9% of each month. When it is not, the shop gets back '
                      '10% of the fees of that month for each full hour without service, up to all of them.')
    doc.add_page_break()
    doc.add_heading('4. Refunds and disputes', 1)
    doc.add_paragraph('The shop can refund a payment in full or in part for 180 days. The provider returns the '
                      'fixed fee when the refund is made on the day of the payment.')
    for text in ('The buyer opens a dispute with the bank.', 'The provider tells the shop within one working day.',
                 'The shop sends its proof within seven days.'):
        doc.add_paragraph(text, style='List Number')
    doc.add_heading('5. End of the agreement', 1)
    doc.add_paragraph('Each side can end this agreement with 60 days of notice in writing. Payments made before '
                      'the last day are paid out as usual.')
    doc.save(OUT / 'provider-agreement.docx')


def costs():
    book = Workbook()
    sheet = book.active
    sheet.title = 'Fees'
    thin = Side(style='thin', color='D0D7DE')
    sheet['A1'] = 'Payment fees, 2026'
    sheet['A1'].font = Font(bold=True, size=14)
    sheet.merge_cells('A1:F1')
    for col, name in enumerate(('Month', 'Orders', 'Turnover', 'Fees', 'Share', 'Twice charged'), 1):
        cell = sheet.cell(3, col, name)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor='1F4E79')
        cell.alignment = Alignment(horizontal='left' if col == 1 else 'right')
    data = [('July', 1180, 48250.5, 7), ('August', 1242, 51904, 9), ('September', 1391, 58716.25, 6),
            ('October', 1530, 66240, 11), ('November', 2264, 104870.75, 23), ('December', 1986, 91455, 0)]
    for index, (month, orders, turnover, twice) in enumerate(data, 4):
        for col, value in enumerate((month, orders, turnover, f'=C{index}*0.014+B{index}*0.25',
                                     f'=D{index}/C{index}', twice), 1):
            cell = sheet.cell(index, col, value)
            cell.border = Border(bottom=thin)
            cell.number_format = {2: '#,##0', 3: '€#,##0.00', 4: '€#,##0.00', 5: '0.00%'}.get(col, 'General')
    sheet['A10'] = 'Total'
    for col, letter in enumerate('BCD', 2):
        cell = sheet.cell(10, col, f'=SUM({letter}4:{letter}9)')
        cell.number_format = '#,##0' if letter == 'B' else '€#,##0.00'
    sheet['E10'], sheet['F10'] = '=D10/C10', '=SUM(F4:F9)'
    sheet['E10'].number_format = '0.00%'
    for cell in sheet[10]:
        cell.font = Font(bold=True)
        cell.border = Border(top=Side(style='medium', color='1F4E79'))
    sheet.conditional_formatting.add('F4:F9', DataBarRule('num', 0, 'num', 25, 'F2A7A0'))
    for letter, width in zip('ABCDEF', (16, 11, 16, 14, 10, 15)):
        sheet.column_dimensions[letter].width = width
    sheet.freeze_panes = 'A4'
    chart = BarChart()
    chart.title, chart.height, chart.width = 'Fees by month', 7, 15
    chart.add_data(Reference(sheet, min_col=4, min_row=3, max_row=9), titles_from_data=True)
    chart.set_categories(Reference(sheet, min_col=1, min_row=4, max_row=9))
    sheet.add_chart(chart, 'A13')
    rates = book.create_sheet('Rates')
    for row in (('Payment', 'Share', 'Fixed fee'), ('European cards', 0.014, 0.25), ('Other cards', 0.029, 0.25),
                ('Bank transfer', 0.008, 0.1)):
        rates.append(row)
    for cell in rates[1]:
        cell.font = Font(bold=True)
    rates.column_dimensions['A'].width = 18
    book.save(OUT / 'payment-fees.xlsx')


def box(slide, place, text, fill, color='FFFFFF', size=16, shape=MSO_SHAPE.ROUNDED_RECTANGLE):
    item = slide.shapes.add_shape(shape, *map(PCm, place))
    item.fill.solid()
    item.fill.fore_color.rgb = Color.from_string(fill)
    item.line.fill.background()
    item.text_frame.text = text
    item.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    line = item.text_frame.paragraphs[0]
    line.alignment = PP_ALIGN.CENTER
    line.runs[0].font.name = FACE
    line.runs[0].font.size, line.runs[0].font.color.rgb = PPt(size), Color.from_string(color)
    return item


def write(slide, place, text, size, color='1B2A3A', bold=False):
    item = slide.shapes.add_textbox(*map(PCm, place))
    item.text_frame.word_wrap = True
    for index, line in enumerate(text.split('\n')):
        part = item.text_frame.paragraphs[0] if not index else item.text_frame.add_paragraph()
        run = part.add_run()
        run.text, run.font.size, run.font.bold = line, PPt(size), bold
        run.font.name, run.font.color.rgb = FACE, Color.from_string(color)
        part.space_after = PPt(8)


def review():
    deck = Presentation()
    deck.slide_width, deck.slide_height = PCm(33.867), PCm(19.05)
    blank = deck.slide_layouts[6]
    first = deck.slides.add_slide(blank)
    first.background.fill.solid()
    first.background.fill.fore_color.rgb = Color.from_string('14304A')
    write(first, (3, 6, 27, 3), 'One order, one charge', 44, 'FFFFFF', True)
    write(first, (3, 9.4, 27, 2), 'Checkout review, December 2026', 22, 'A9C7E4')
    second = deck.slides.add_slide(blank)
    write(second, (2, 1.2, 30, 2), 'A retry finds the stored payment', 32, bold=True)
    boxes = [box(second, (2 + 8 * index, 6, 5.6, 2.6), text, fill) for index, (text, fill) in enumerate(
        (('Checkout', '2F6DB5'), ('Store', '3C8D6B'), ('Gateway', '8A5BB0'), ('Bank', 'C46A2B')))]
    for left, right in zip(boxes, boxes[1:]):
        arrow = second.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, left.left + left.width, PCm(7.3), right.left, PCm(7.3))
        arrow.line.color.rgb, arrow.line.width = Color.from_string('7A8794'), PPt(2.5)
    write(second, (2, 10.5, 29, 6), 'The order ID is the key of the payment.\nThe store answers a retry before the '
          'gateway is asked.\nThe bank sees each order once.', 20)
    third = deck.slides.add_slide(blank)
    write(third, (2, 1.2, 30, 2), 'Orders charged twice', 32, bold=True)
    data = CategoryChartData()
    data.categories = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    data.add_series('Charged twice', (7, 9, 6, 11, 23, 0))
    chart = third.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, PCm(2), PCm(4), PCm(19), PCm(13), data).chart
    chart.font.name, chart.font.size = FACE, PPt(14)
    chart.has_legend, chart.has_title = True, False
    chart.legend.position, chart.legend.include_in_layout = XL_LEGEND_POSITION.BOTTOM, False
    write(third, (22.5, 5, 9.5, 9), '56 buyers paid twice in six months.\nNo one did after the release on 2 December.', 20)
    deck.save(OUT / 'checkout-review.pptx')


agreement()
costs()
review()
