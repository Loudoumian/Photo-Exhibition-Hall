import re

def clean_up_injections():
    with open('frontend/script.js', 'r', encoding='utf-8') as f:
        content = f.read()

    # The bad injection:
    bad_inject = "    document.querySelector('.lb-glass-bg').style.backgroundImage = 'none';\n"
    
    # We want to remove this if it's NOT inside openLb.
    # In openLb, we need it. But wait, in openLb I did:
    # `if (isVideo) {\n    document.querySelector('.lb-glass-bg').style.backgroundImage = 'none';\n`
    # Let's just find `openLb` and keep it there, remove it everywhere else.
    
    parts = content.split('function openLb(i) {')
    if len(parts) == 2:
        parts[0] = parts[0].replace(bad_inject, '')
        
        # Check inside openLb... actually, there is a function closeLb() after it.
        # But `renderFilmstrip` is BEFORE openLb, and `render` is also before it.
        # So parts[0] contains render and renderFilmstrip.
        # Removing `bad_inject` from parts[0] is perfect.
        content = parts[0] + 'function openLb(i) {' + parts[1]
        
    with open('frontend/script.js', 'w', encoding='utf-8') as f:
        f.write(content)

clean_up_injections()
print("Cleaned up bad injections.")
