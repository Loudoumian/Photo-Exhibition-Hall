import re

def update_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Replace fetch('photos.json')
    content = re.sub(r"fetch\('photos\.json'\)", "fetch(window.VISION_CONFIG.DATA_BASE)", content)

    # Replace 'assets/...' in strings
    # template literals: `assets/something` -> `${window.VISION_CONFIG.ASSETS_BASE}/something`
    content = re.sub(r"`assets/([^`]*)`", r"`${window.VISION_CONFIG.ASSETS_BASE}/\1`", content)
    
    # string literals: 'assets/something' -> window.VISION_CONFIG.ASSETS_BASE + '/something'
    content = re.sub(r"'assets/([^']*)'", r"window.VISION_CONFIG.ASSETS_BASE + '/\1'", content)
    content = re.sub(r'"assets/([^"]*)"', r"window.VISION_CONFIG.ASSETS_BASE + '/\1'", content)

    # API calls
    content = re.sub(r"fetch\('/api/([^']*)'", r"fetch(window.VISION_CONFIG.API_BASE + '/\1'", content)
    content = re.sub(r'fetch\("/api/([^"]*)"', r'fetch(window.VISION_CONFIG.API_BASE + "/\1"', content)

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

update_file('frontend/script.js')
update_file('frontend/curator.js')
print("Updated js files.")
