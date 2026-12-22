import csv
from accessibility_checks import audit
import io
import pymupdf
from playwright.sync_api import expect

def check_exports(page, root, state):
    center = root.get_by_role("region", name="Export Center")
    def button(name):
        return center.get_by_role("button", name=name, exact=True)
    def generate(action, fmt):
        button(action).click()
        expect(button("Download "+fmt)).to_be_visible(timeout=30000)
        expect(center).to_contain_text(state)
        with page.expect_download() as download:
            button("Download "+fmt).click()
        expect(center).to_contain_text("Download initiated")
        return download.value.path().read_bytes()
    root.get_by_role("button", name="Export Center").click()
    if state=="DRAFT":
        for w in [320,390,768,1440]:
            page.set_viewport_size({"width":w,"height":1050})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.route("**/export.worker-*.js",lambda route:route.fulfill(content_type="application/javascript",body="self.onmessage=()=>{}"),times=1)
        button("Generate Excel Workbook").click()
        expect(button("Generate PDF Report")).to_be_disabled()
        button("Cancel generation").click()
        page.route("**/export.worker-*.js",lambda route:route.abort(),times=1)
        button("Generate PDF Report").click()
        expect(button("Retry")).to_be_visible()
        audit(page, "export-error")
        action="Retry"
    else:
        action="Generate PDF Report"
    data=generate(action,"PDF")
    doc=pymupdf.open(stream=data,filetype="pdf")
    text=" ".join(p.get_text() for p in doc)
    assert len(doc)>1 and state in text and "Matching methodology" in text and "Audit summary" in text and "NPR" in text and "USD" in text,text
    for i,p in enumerate(doc):
        assert f"Page {i+1} of {len(doc)}" in p.get_text()
        assert ("DRAFT" in p.get_text())==(state!="FINALIZED")
    if state=="DRAFT":
        assert doc[0].get_images()
        assert 'PDF cannot display this text' in text
        expect(center.get_by_role('alert')).to_contain_text('XLSX')
        doc[0].get_pixmap(matrix=pymupdf.Matrix(1.6,1.6)).save("screenshots/export-pdf.png")
        data=generate("Generate Excel Workbook","XLSX")
        assert data.startswith(b'PK')
        center.screenshot(path="screenshots/export-workbook.png")
        audit(page, "workbook")
        for c in ["Matched","Needs Review","Bank Only","Ledger Only","Duplicate Candidates","Ineligible Records","Settlement checks","Audit Trail"]:
            data=generate("Export "+c,"CSV")
            assert data.startswith(b'\xef\xbb\xbf')
            records=list(csv.reader(io.StringIO(data.decode("utf-8-sig"))))
            assert all(len(r)==len(records[0]) for r in records)
            assert state in data.decode()
        center.screenshot(path="screenshots/export-csv.png")
    root.get_by_role("button", name="Finalization").click()
    expect(center).to_have_count(0)
    print(state,"exports passed",flush=True)

