import re

def remove_scratchcard_and_add_feature():
    with open('frontend/script.js', 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. Remove scratchHtml logic
    content = re.sub(r'const isSecret = \(i % 6 === 3\);.*?let scratchHtml = isSecret \? `<canvas class="scratch-canvas"></canvas>` : \'\';', '', content, flags=re.DOTALL)
    content = content.replace('${scratchHtml}', '')
    
    # 2. Remove initScratchCard call
    content = re.sub(r'if \(isSecret\) \{[\s\S]*?initScratchCard\(cvs\), 100\);\s*\}\s*\}', '', content)
    
    # 3. Remove initScratchCard function
    content = re.sub(r'// ── 3\. Scratchcard Reveal ────────────────────────────────[\s\S]*?\}\n', '', content)
    
    # 4. Add Ambilight logic to Lightbox openLb()
    # Find openLb
    # Add a blurred background image element in the lightbox if it doesn't exist.
    # In index.html, there's `<div class="lb-glass-bg"></div>`. We can set its background.
    
    ambilight_inject = """  if (isVideo) {
    document.querySelector('.lb-glass-bg').style.backgroundImage = 'none';
"""
    content = content.replace('  if (isVideo) {', ambilight_inject)

    ambilight_img_inject = """    lbImg.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;
    lbImg.style.display = 'block';
    // Ambilight effect
    document.querySelector('.lb-glass-bg').style.backgroundImage = `url(${window.VISION_CONFIG.ASSETS_BASE}/${p.filename})`;
    document.querySelector('.lb-glass-bg').style.backgroundSize = 'cover';
    document.querySelector('.lb-glass-bg').style.backgroundPosition = 'center';
    document.querySelector('.lb-glass-bg').style.filter = 'blur(60px) saturate(200%) brightness(0.6)';
    document.querySelector('.lb-glass-bg').style.transform = 'scale(1.2)';
"""
    content = content.replace("    lbImg.src = `${window.VISION_CONFIG.ASSETS_BASE}/${p.filename}`;\n    lbImg.style.display = 'block';", ambilight_img_inject)

    with open('frontend/script.js', 'w', encoding='utf-8') as f:
        f.write(content)

remove_scratchcard_and_add_feature()
print("Removed scratchcard and added Lightbox Ambilight.")
