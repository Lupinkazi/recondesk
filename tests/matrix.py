import subprocess, sys, os
failed = []
os.environ['RECON_URL']='http://localhost:4186'
for engine in sys.argv[1:] or ['msedge','chromium','chrome','firefox','webkit']:
    os.environ['RECON_BROWSER']=engine
    for suite in ['import','mapping','normalization','matching','review','archive','vault','archive_storage','vault_storage','licensing']:
        command = ['node','tests/licensing-browser.mjs'] if suite=='licensing' else [sys.executable,'tests/'+suite+('' if suite.endswith('storage') else '_browser')+'.py']
        with open(f'{engine}-{suite}.log','w',encoding='utf8') as log:
            try:
                result=subprocess.run(command,stdout=log,stderr=subprocess.STDOUT,timeout=180).returncode
            except subprocess.TimeoutExpired:
                result='TIMEOUT'
        print(engine,suite,result,flush=True)
        if result: failed.append((engine,suite))
sys.exit(bool(failed))
