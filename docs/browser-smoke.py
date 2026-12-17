from pathlib import Path
import os, shutil
from playwright.sync_api import sync_playwright
import zipfile,io
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1440,'height':1000})
 page.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
 page.goto('http://localhost:3000')
 page.get_by_role('heading',name='New split').wait_for()
 page.get_by_role('button',name='01:08 Alpine escape').click()
 page.get_by_role('button',name='Split video').click()
 page.get_by_role('heading',name='Generated clips (2)').wait_for(timeout=90000)
 url=page.url.replace('/editor/','/api/jobs/')
 z=zipfile.ZipFile(io.BytesIO(page.request.get(url+'/zip').body()))
 print(z.namelist())
 assert len(z.namelist())==2
 assert page.request.get(url+'/clips/1.jpg').status==200
 assert page.request.get(url+'/source',headers={'Range':'bytes=0-512'}).status==206
 assert page.request.get(url+'/clips/1.mp4?download=1').status==200
 selected=zipfile.ZipFile(io.BytesIO(page.request.get(url+'/zip?clips=1').body()))
 assert selected.namelist()==['clip-2.mp4']
 page.get_by_role('button',name='Preview clip 2').click()
 page.locator('video').evaluate("v => v.readyState >= 1 ? true : new Promise((resolve,reject) => {v.addEventListener('loadedmetadata',resolve,{once:true}); setTimeout(()=>reject(Error('Metadata timeout')),8000)})")
 assert abs(page.locator('video').evaluate('v=>v.duration')-8)<0.1
 assert browser.new_context().request.get(url).status==404
 page.reload()
 page.get_by_role('heading',name='Generated clips (2)').wait_for()
 page.goto('http://localhost:3000')
 page.set_viewport_size({'width':390,'height':844})
 assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
 page.get_by_role('button',name='Open navigation').click()
 page.get_by_role('link',name='My projects').click()
 page.get_by_text('Alpine escape.mp4').wait_for()
 page.goto('http://localhost:3000/upload')
 page.locator('input[type=file]').set_input_files(str(Path('backend/samples/coast.mp4').resolve()))
 page.get_by_role('heading',name='coast.mp4').wait_for()
 print('Browser upload, sample split, thumbnail, ZIP, ownership, refresh, mobile navigation passed.')
 browser.close()
