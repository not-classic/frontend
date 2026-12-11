"""
NOT CLASSIC — recadre et compresse les photos du client (IMAGES/, ajout du 11 décembre 2026) pour le site.
Usage : python scripts/prepare_new_photos.py   (depuis FRONTEND/, nécessite Pillow)

Sorties : public/demo/products/*.webp (fiches produit, format 3:4) et public/brand/lookbook/*.webp (accueil, contact).
"""
import os
from PIL import Image, ImageDraw, ImageFilter

SRC = 'IMAGES'
PRODUCTS = os.path.join('public', 'demo', 'products')
LOOKBOOK = os.path.join('public', 'brand', 'lookbook')
CREW = os.path.join(SRC, 'IMG_9178.PNG')
STREET = os.path.join(SRC, 'IMG_9208.PNG')
DUO = os.path.join(SRC, 'WhatsApp Image 2026-12-09 at 18.12.29 (1).jpeg')
SCARF = os.path.join(SRC, 'WhatsApp Image 2026-12-09 at 18.12.29.jpeg')
CAPS = os.path.join(SRC, 'WhatsApp Image 2026-12-09 at 18.12.41.jpeg')


def crop(path, box, out, width, quality=80):
    """`box` en fractions de l'image (gauche, haut, droite, bas)."""
    im = Image.open(path).convert('RGB')
    w, h = im.size
    im = im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(out, 'WEBP', quality=quality, method=6)
    print(out, im.size, os.path.getsize(out) // 1024, 'Ko')


def grey(im, box):
    """Ton médian du fond clair dans une zone (les pixels sombres des casquettes sont ignorés)."""
    px = sorted(p for p in im.crop(box).convert('L').get_flattened_data() if p > 140)
    return px[len(px) // 2] if px else 190


def caps_tall(out):
    """Les trois casquettes en quinconce, au format portrait (panneau de l'accueil)."""
    canvas = Image.new('RGB', (1000, 1250), (196, 196, 196))
    draw = ImageDraw.Draw(canvas)
    for y in range(1250):  # même dégradé que le fond du studio photo
        t = 206 - round(26 * y / 1250)
        draw.line((0, y, 1000, y), fill=(t, t, t))
    names = ('casquette-trucker-interdit-1', 'casquette-trucker-nc-1', 'casquette-trucker-nc-tag-1')
    for i, name in enumerate(names):
        piece = Image.open(os.path.join(PRODUCTS, name + '.webp')).convert('RGB').crop((0, 250, 900, 950)).resize((600, 467), Image.LANCZOS)
        mask = Image.new('L', piece.size, 0)
        ImageDraw.Draw(mask).rectangle((40, 40, 560, 427), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(16))
        # Ne garde que la casquette et son ombre : le fond de la photo est multiplié dans le dégradé
        tone = piece.resize((1, 1), Image.BOX, box=(60, 8, 540, 20)).getpixel((0, 0))[0] / canvas.getpixel((500, 40 + i * 395))[0]
        piece = piece.point(lambda v, k=tone: min(255, round(v / k)))
        canvas.paste(piece, (30 if i % 2 == 0 else 370, 6 + i * 392), mask)
    canvas.save(out, 'WEBP', quality=84, method=6)
    print(out, canvas.size, os.path.getsize(out) // 1024, 'Ko')


def cap(box, out, cover=()):
    """Casquette isolée sur un fond gris continu 3:4 (la photo d'origine réunit les trois modèles)."""
    im = Image.open(CAPS).convert('RGB')
    w, h = im.size
    piece = im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    piece = piece.resize((900, round(piece.height * 900 / piece.width)), Image.LANCZOS)
    ph = piece.height
    # Fond : dégradé bilinéaire calculé sur les quatre coins clairs de la photo
    tones = [grey(piece, b) for b in ((0, 0, 200, 120), (700, 0, 900, 120), (0, ph - 120, 200, ph), (700, ph - 120, 900, ph))]
    small = Image.new('L', (2, 2))
    small.putdata(tones)
    backdrop = small.resize((900, ph), Image.BICUBIC)
    canvas = Image.new('L', (900, 1200))
    top = (1200 - ph) // 2
    canvas.paste(backdrop.crop((0, 0, 900, 1)).resize((900, top)), (0, 0))
    canvas.paste(backdrop, (0, top))
    canvas.paste(backdrop.crop((0, ph - 1, 900, ph)).resize((900, 1200 - top - ph)), (0, top + ph))
    canvas = canvas.convert('RGB')
    # Fondu de la photo dans le fond ; `cover` masque les morceaux des casquettes voisines
    mask = Image.new('L', piece.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rectangle((26, 26, 874, ph - 26), fill=255)
    for (x0, y0, x1, y1) in cover:
        draw.rectangle((x0 * 900, y0 * ph, x1 * 900, y1 * ph), fill=0)
    canvas.paste(piece, (0, top), mask.filter(ImageFilter.GaussianBlur(11)))
    canvas.save(out, 'WEBP', quality=84, method=6)
    print(out, canvas.size, os.path.getsize(out) // 1024, 'Ko')

def main():
    os.makedirs(PRODUCTS, exist_ok=True)
    os.makedirs(LOOKBOOK, exist_ok=True)
    p = lambda name: os.path.join(PRODUCTS, name + '.webp')
    k = lambda name: os.path.join(LOOKBOOK, name + '.webp')

    crop(SCARF, (0.0, 0.0, 1.0, 0.889), p('foulard-bogolan-ocre-1'), 900)
    crop(DUO, (0.0, 0.14, 0.62, 0.663), p('foulard-bogolan-ocre-2'), 900)
    crop(DUO, (0.44, 0.35, 1.0, 0.822), p('foulard-bogolan-rouge-1'), 900)
    crop(DUO, (0.0, 0.1, 1.0, 0.943), p('foulard-bogolan-rouge-2'), 900)

    cap((0.285, 0.0, 0.735, 0.452), p('casquette-trucker-interdit-1'), cover=((0.0, 0.88, 0.22, 1.0), (0.93, 0.9, 1.0, 1.0)))
    cap((0.03, 0.41, 0.53, 0.94), p('casquette-trucker-nc-1'), cover=((0.5, 0.0, 1.0, 0.06), (0.72, 0.0, 1.0, 0.13)))
    cap((0.515, 0.425, 1.0, 0.94), p('casquette-trucker-nc-tag-1'), cover=((0.0, 0.0, 0.42, 0.06),))

    crop(STREET, (0.22, 0.36, 0.74, 0.88), p('hoodie-blanc-logo-dos-1'), 900)
    crop(CREW, (0.30, 0.21, 0.64, 0.551), p('hoodie-blanc-logo-dos-2'), 900)
    crop(CREW, (0.60, 0.19, 1.0, 0.59), p('hoodie-rouge-surpique-1'), 900)
    crop(CREW, (0.56, 0.2, 1.0, 1.0), p('hoodie-rouge-surpique-2'), 900)
    crop(CREW, (0.0, 0.215, 0.34, 0.555), p('blouson-monogramme-beige-1'), 900)
    crop(CREW, (0.0, 0.2, 0.4, 0.87), p('blouson-monogramme-beige-2'), 900)

    crop(STREET, (0, 0, 1, 1), k('street'), 1400, 78)
    crop(STREET, (0, 0.12, 1, 0.9), k('street-sm'), 760, 74)
    crop(CREW, (0, 0, 1, 1), k('crew'), 1400, 78)
    crop(CREW, (0, 0.1, 1, 1), k('crew-sm'), 760, 74)
    crop(DUO, (0, 0.13, 1, 1), k('scarves'), 1000, 80)
    caps_tall(k('caps-tall'))


if __name__ == '__main__':
    main()
