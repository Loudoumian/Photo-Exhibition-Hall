import re

def fix_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Fix: src=window.VISION_CONFIG.ASSETS_BASE + '/something' -> src="${window.VISION_CONFIG.ASSETS_BASE}/something"
    # Actually, we should replace `src=window.VISION_CONFIG.ASSETS_BASE + '/` with `src="${window.VISION_CONFIG.ASSETS_BASE}/`
    # and then find the ending `'` or closing tag to put `"`.
    # Wait, the easiest way is to find exactly what I replaced.
    
    # I replaced '"assets/..."' with 'window.VISION_CONFIG.ASSETS_BASE + "/..."' 
    # But it was inside a template literal!
    # Wait, the original code had: `<img src="assets/${data.preview}" ...>`
    # I matched `"assets/([^"]*)"` and replaced with `window.VISION_CONFIG.ASSETS_BASE + '/\1'`
    # So it became `<img src=window.VISION_CONFIG.ASSETS_BASE + '/${data.preview}' ...>`
    # We want to change that back to `<img src="${window.VISION_CONFIG.ASSETS_BASE}/${data.preview}" ...>`

    content = re.sub(r"window\.VISION_CONFIG\.ASSETS_BASE \+ '/([^']*)'", r'"${window.VISION_CONFIG.ASSETS_BASE}/\1"', content)
    
    # Also I might have broken double quotes.
    content = re.sub(r'window\.VISION_CONFIG\.ASSETS_BASE \+ "/([^"]*)"', r'"${window.VISION_CONFIG.ASSETS_BASE}/\1"', content)
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

fix_file('frontend/script.js')
fix_file('frontend/curator.js')
print("Fixed files.")
