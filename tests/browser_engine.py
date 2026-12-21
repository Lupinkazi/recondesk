import os

def launch(pw):
    engine = os.getenv('RECON_BROWSER', 'msedge')
    browser = (pw.chromium.launch(channel=engine) if engine in ('msedge', 'chrome')
               else getattr(pw, engine).launch())
    print(engine, browser.version, flush=True)
    return browser
