"""Optional local axe checks. Never collect DOM contents or field values."""
import os

def audit(page, label):
    if not os.getenv("AXE_PATH"):
        return
    if not page.evaluate("!!globalThis.axe"):
        page.evaluate(open(os.environ["AXE_PATH"], encoding="utf8").read())
    results = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
        values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}))
        .violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary])""")
    print("axe", label, results, flush=True)
    assert not results, label
