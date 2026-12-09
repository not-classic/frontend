"""
NOT CLASSIC — génère les visuels de DÉMO du Custom Studio (mockups + designs).
Usage : python scripts/generate_studio_demo.py   (depuis FRONTEND/, nécessite Pillow)

Mockups : 3 calques par (vêtement, mannequin, vue), 1000 × 1200 px
  - base   : mannequin stylisé (tête, cou, bras), non teinté ;
  - mask   : silhouette du vêtement en blanc opaque → teintée par la couleur choisie ;
  - shadow : plis et détails en niveaux de gris (alpha = silhouette), appliqués en « multiply ».
Ce sont des visuels provisoires : les vrais mockups photo se chargent en back-office (Studio > Mockups).
"""
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

W, H = 1000, 1200
SS = 3  # suréchantillonnage pour l'anticrénelage
OUT = os.path.join('public', 'demo', 'studio')
IMPACT = 'C:/Windows/Fonts/impact.ttf'
ARIAL_BOLD = 'C:/Windows/Fonts/arialbd.ttf'

BODY = {  # demi-largeurs relatives
    'm': dict(shoulder=0.245, chest=0.235, waist=0.228, hem=0.235, neck=0.062, head=0.075),
    'f': dict(shoulder=0.225, chest=0.215, waist=0.185, hem=0.21, neck=0.055, head=0.068),
}
GARMENTS = {
    'tshirt': dict(hem=0.80, sleeve='short'),
    'polo': dict(hem=0.79, sleeve='short'),
    'hoodie': dict(hem=0.83, sleeve='long'),
}
SHOULDER_Y, ARMPIT_Y, NECK_Y = 0.215, 0.335, 0.19


def px(points):
    return [(x * W * SS, y * H * SS) for x, y in points]


def bezier(p0, p1, p2, n=16):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / n for i in range(n + 1))]


def mirror(points):
    return [(1 - x, y) for x, y in reversed(points)]


def garment_outline(kind, body, view):
    b, g = BODY[body], GARMENTS[kind]
    sx, cx, wx, hx, nx = 0.5 + b['shoulder'], 0.5 + b['chest'], 0.5 + b['waist'], 0.5 + b['hem'], b['neck']
    depth = 0.065 if view == 'front' and kind == 'tshirt' else (0.03 if view == 'front' else 0.012)
    neck = bezier((0.5, NECK_Y + depth), (0.5 + nx, NECK_Y + depth), (0.5 + nx, NECK_Y))
    if g['sleeve'] == 'short':
        sleeve = [(sx + 0.125, SHOULDER_Y + 0.15), (sx + 0.075, SHOULDER_Y + 0.195)]
    else:
        sleeve = [(sx + 0.05, 0.50), (sx + 0.07, 0.745), (sx + 0.005, 0.76), (sx - 0.01, 0.52)]
    right = neck + [(sx, SHOULDER_Y)] + sleeve + [(cx, ARMPIT_Y), (wx, 0.58)] + \
        bezier((hx, g['hem']), (0.5 + b['hem'] * 0.5, g['hem'] + 0.012), (0.5, g['hem'] + 0.012))[:-1]
    return right + mirror(right)


def silhouette(points, extra=()):
    img = Image.new('L', (W * SS, H * SS), 0)
    d = ImageDraw.Draw(img)
    d.polygon(px(points), fill=255)
    for shape in extra:
        d.polygon(px(shape), fill=255)
    return img


def hood_shapes(body, view):
    n = BODY[body]['neck']
    if view == 'front':  # capuche baissée : bourrelet autour du cou
        outer = bezier((0.5 - n - 0.05, SHOULDER_Y + 0.01), (0.5, NECK_Y - 0.07), (0.5 + n + 0.05, SHOULDER_Y + 0.01))
        inner = bezier((0.5 + n + 0.01, NECK_Y + 0.01), (0.5, NECK_Y + 0.075), (0.5 - n - 0.01, NECK_Y + 0.01))
        return [outer + inner]
    return [bezier((0.5 - 0.15, 0.21), (0.5, 0.17), (0.5 + 0.15, 0.21)) + bezier((0.5 + 0.13, 0.25), (0.5, 0.40), (0.5 - 0.13, 0.25))]


def base_layer(kind, body):
    """Mannequin : tête, cou et bras dans un gris profond, sous le vêtement."""
    b, g = BODY[body], GARMENTS[kind]
    img = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    skin = (150, 150, 146, 255)  # gris moyen : lisible sur le fond clair du Studio (#d6d5d1)
    hw, nw = b['head'], b['neck'] * 0.7
    d.ellipse(px([(0.5 - hw, 0.035), (0.5 + hw, 0.035 + hw * 2.2)]), fill=skin)
    d.rectangle(px([(0.5 - nw, 0.13), (0.5 + nw, NECK_Y + 0.05)]), fill=skin)
    sx = 0.5 + b['shoulder']
    for side in (1, -1):
        if g['sleeve'] == 'short':
            arm = [(sx + 0.115, SHOULDER_Y + 0.12), (sx + 0.065, SHOULDER_Y + 0.2), (sx + 0.045, 0.74), (sx + 0.09, 0.745)]
        else:
            arm = [(sx + 0.015, 0.74), (sx + 0.065, 0.74), (sx + 0.06, 0.80), (sx + 0.02, 0.80)]
        if side == -1:
            arm = [(1 - x, y) for x, y in arm]
        d.polygon(px(arm), fill=skin)
        hand_x = (sx + 0.067 if g['sleeve'] == 'short' else sx + 0.04)
        hand_x = hand_x if side == 1 else 1 - hand_x
        d.ellipse(px([(hand_x - 0.026, 0.735), (hand_x + 0.026, 0.80)]), fill=skin)
    return img.resize((W, H), Image.LANCZOS)


def shadow_layer(kind, body, view, mask_ss):
    """Niveaux de gris proches du blanc (multiply ne fait qu'assombrir) : plis, coutures, détails."""
    b, g = BODY[body], GARMENTS[kind]
    shade = Image.new('L', (W * SS, H * SS), 238)
    d = ImageDraw.Draw(shade)
    sx = 0.5 + b['shoulder']
    lw = 5 * SS
    # Volumes : flancs plus sombres, centre plus clair
    for i in range(14):
        t = i / 14
        d.rectangle(px([(0.5 - b['chest'] - 0.02 + t * 0.03, 0.2), (0.5 - b['chest'] + t * 0.03, 0.9)]), fill=int(185 + t * 50))
        d.rectangle(px([(0.5 + b['chest'] - t * 0.03, 0.2), (0.5 + b['chest'] + 0.02 - t * 0.03, 0.9)]), fill=int(185 + t * 50))
    # Plis sous les bras et à la taille
    for side in (1, -1):
        cx = 0.5 + side * b['chest']
        d.line(px([(cx, ARMPIT_Y + 0.01), (cx - side * 0.09, 0.45)]), fill=200, width=lw * 3)
        d.line(px([(cx - side * 0.02, 0.56), (cx - side * 0.12, 0.62)]), fill=210, width=lw * 2)
        if g['sleeve'] == 'short':
            d.line(px([(0.5 + side * (b['shoulder'] + 0.02), SHOULDER_Y + 0.02), (0.5 + side * (b['shoulder'] + 0.1), SHOULDER_Y + 0.16)]), fill=205, width=lw * 2)
        else:
            for y in (0.42, 0.56, 0.66):
                d.line(px([(0.5 + side * (sx - 0.5 - 0.005), y), (0.5 + side * (sx - 0.5 + 0.055), y + 0.02)]), fill=200, width=lw * 2)
            d.rectangle(px([(0.5 + side * (sx - 0.5 + 0.005), 0.715), (0.5 + side * (sx - 0.5 + 0.07), 0.76)]) if side == 1 else
                        px([(0.5 - (sx - 0.5 + 0.07), 0.715), (0.5 - (sx - 0.5 + 0.005), 0.76)]), fill=215)
    # Bord-côte en bas
    hem = g['hem']
    d.rectangle(px([(0.2, hem - (0.045 if kind == 'hoodie' else 0.012)), (0.8, hem + 0.02)]), fill=215 if kind == 'hoodie' else 228)
    # Encolure
    n = b['neck']
    if kind == 'tshirt':
        depth = 0.065 if view == 'front' else 0.012
        d.line(px(bezier((0.5 - n, NECK_Y), (0.5, NECK_Y + depth * 2), (0.5 + n, NECK_Y))), fill=170, width=lw * 3)
    if kind == 'polo':
        if view == 'front':
            for side in (1, -1):
                flap = [(0.5, NECK_Y + 0.035), (0.5 + side * (n + 0.005), NECK_Y - 0.005), (0.5 + side * (n + 0.06), NECK_Y + 0.055), (0.5 + side * 0.015, NECK_Y + 0.07)]
                d.polygon(px(flap), fill=250, outline=150, width=lw)
            d.rectangle(px([(0.5 - 0.022, NECK_Y + 0.06), (0.5 + 0.022, NECK_Y + 0.18)]), outline=165, width=lw)
            for y in (0.09, 0.125, 0.16):
                d.ellipse(px([(0.5 - 0.007, NECK_Y + y - 0.007), (0.5 + 0.007, NECK_Y + y + 0.007)]), fill=150)
        else:
            d.rectangle(px([(0.5 - n - 0.01, NECK_Y - 0.01), (0.5 + n + 0.01, NECK_Y + 0.035)]), fill=248, outline=160, width=lw)
    if kind == 'hoodie':
        for shape in hood_shapes(body, view):
            d.polygon(px(shape), fill=226, outline=165, width=lw)
        if view == 'front':
            d.polygon(px([(0.5 - 0.17, 0.60), (0.5 + 0.17, 0.60), (0.5 + 0.2, 0.76), (0.5 - 0.2, 0.76)]), outline=170, width=lw)
            for side in (1, -1):
                d.line(px([(0.5 + side * 0.03, NECK_Y + 0.05), (0.5 + side * 0.035, NECK_Y + 0.2)]), fill=150, width=lw * 2)
    shade = shade.filter(ImageFilter.GaussianBlur(4 * SS))
    rgba = Image.merge('RGBA', (shade, shade, shade, mask_ss))
    return rgba.resize((W, H), Image.LANCZOS)


def make_mockups():
    out = os.path.join(OUT, 'mockups')
    os.makedirs(out, exist_ok=True)
    for kind in GARMENTS:
        for body in BODY:
            base_layer(kind, body).save(os.path.join(out, f'{kind}-{body}-base.png'), optimize=True)
            for view in ('front', 'back'):
                extra = hood_shapes(body, view) if kind == 'hoodie' else ()
                mask_ss = silhouette(garment_outline(kind, body, view), extra)
                mask = Image.merge('RGBA', (mask_ss, mask_ss, mask_ss, mask_ss)).resize((W, H), Image.LANCZOS)
                mask.save(os.path.join(out, f'{kind}-{body}-{view}-mask.png'), optimize=True)
                shadow_layer(kind, body, view, mask_ss).save(os.path.join(out, f'{kind}-{body}-{view}-shadow.png'), optimize=True)


def crop_alpha(img):
    return img.crop(img.getbbox())


def recolor(img, rgb_for_dark):
    """Pixels sombres du logo → couleur donnée ; rouge conservé ; blanc → transparent."""
    out = Image.new('RGBA', img.size)
    src, dst = img.load(), out.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = src[x, y]
            if a == 0:
                continue
            if r > 150 and g < 90 and b < 90:
                dst[x, y] = (227, 6, 19, a)
            else:
                lum = (r + g + b) / 3
                dst[x, y] = (*rgb_for_dark, int((255 - lum) * a / 255))
    return out


def text_design(lines, colors, size=170, gap=10):
    font = ImageFont.truetype(IMPACT, size)
    widths = [font.getbbox(t)[2] for t in lines]
    img = Image.new('RGBA', (max(widths) + 40, len(lines) * (size + gap) + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for i, (t, c) in enumerate(zip(lines, colors)):
        d.text((20, 20 + i * (size + gap)), t, font=font, fill=c)
    return crop_alpha(img)


def make_designs():
    out = os.path.join(OUT, 'designs')
    os.makedirs(out, exist_ok=True)
    logo = Image.open(os.path.join('IMAGES', 'Not classic .png')).convert('RGBA')
    logo = logo.resize((logo.width // 2, logo.height // 2), Image.LANCZOS)
    designs = {
        'logo-black': crop_alpha(recolor(logo, (17, 17, 17))),
        'logo-white': crop_alpha(recolor(logo, (255, 255, 255))),
        'slogan-white': text_design(['THINK DIFFERENT.', 'WEAR DIFFERENT.'], ['white', (227, 6, 19)]),
        'slogan-black': text_design(['THINK DIFFERENT.', 'WEAR DIFFERENT.'], [(17, 17, 17), (227, 6, 19)]),
        'not-for-everyone': text_design(['NOT FOR', 'EVERYONE'], ['white', 'white'], size=220),
        'mindset': text_design(['MINDSET'], ['white'], size=120),
    }
    # Symbole : uniquement les pixels rouges du logo (cercle barré)
    red = Image.new('RGBA', logo.size)
    s, r = logo.load(), red.load()
    for y in range(logo.height):
        for x in range(logo.width):
            p = s[x, y]
            if p[3] and p[0] > 150 and p[1] < 90 and p[2] < 90:
                r[x, y] = (227, 6, 19, p[3])
    designs['symbol-red'] = crop_alpha(red.crop((0, 0, logo.width, int(logo.height * 0.45))))
    # Soulignement rouge sous NOT FOR EVERYONE
    nfe = designs['not-for-everyone']
    canvas = Image.new('RGBA', (nfe.width, nfe.height + 60), (0, 0, 0, 0))
    canvas.paste(nfe, (0, 0))
    ImageDraw.Draw(canvas).rectangle([0, nfe.height + 25, nfe.width, nfe.height + 50], fill=(227, 6, 19, 255))
    designs['not-for-everyone'] = canvas
    for name, img in designs.items():
        if img.width > 1200:
            img = img.resize((1200, round(img.height * 1200 / img.width)), Image.LANCZOS)
        img.save(os.path.join(out, f'{name}.png'), optimize=True)
        print(f'{name}: {img.width}x{img.height}')


if __name__ == "__main__" and not os.environ.get("PREVIEWS_ONLY"):
    make_mockups()
    make_designs()


# ---------- Aperçus de créations (données de démo du tableau de bord) ----------
PREVIEW_ZONES = {  # mêmes zones que db/demo/V4_1__seed_studio_demo.sql
    ('tshirt', 'CHEST_CENTER'): (0.37, 0.29, 0.26, 0.24), ('hoodie', 'CHEST_CENTER'): (0.37, 0.36, 0.26, 0.20),
    ('polo', 'CHEST_LEFT'): (0.565, 0.30, 0.10, 0.08),
}
PREVIEWS = [  # (fichier, vêtement, mannequin, couleur, design, zone)
    ('p1', 'tshirt', 'm', (17, 17, 17), 'slogan-white', 'CHEST_CENTER'),
    ('p2', 'hoodie', 'f', (245, 245, 242), 'logo-black', 'CHEST_CENTER'),
    ('p3', 'polo', 'm', (91, 91, 60), 'mindset', 'CHEST_LEFT'),
    ('p4', 'tshirt', 'f', (119, 119, 119), 'symbol-red', 'CHEST_CENTER'),
    ('p5', 'hoodie', 'm', (17, 17, 17), 'not-for-everyone', 'CHEST_CENTER'),
    ('p6', 'polo', 'f', (245, 245, 242), 'symbol-red', 'CHEST_LEFT'),
]


def make_previews():
    out = os.path.join(OUT, 'previews')
    os.makedirs(out, exist_ok=True)
    m = os.path.join(OUT, 'mockups')
    for name, kind, body, color, design, zone in PREVIEWS:
        img = Image.new('RGBA', (W, H), (214, 213, 209, 255))
        img.alpha_composite(Image.open(os.path.join(m, f'{kind}-{body}-base.png')))
        mask = Image.open(os.path.join(m, f'{kind}-{body}-front-mask.png')).split()[3]
        fabric = Image.new('RGBA', (W, H), color + (255,))
        x, y, w, h = PREVIEW_ZONES[(kind, zone)]
        d = Image.open(os.path.join(OUT, 'designs', f'{design}.png')).convert('RGBA')
        scale = min(w * W / d.width, h * H / d.height) * 0.85
        d = d.resize((max(1, round(d.width * scale)), max(1, round(d.height * scale))), Image.LANCZOS)
        fabric.alpha_composite(d, (round((x + w / 2) * W - d.width / 2), round((y + h / 2) * H - d.height / 2)))
        fabric.putalpha(ImageChops.multiply(fabric.split()[3], mask))
        img.alpha_composite(fabric)
        shadow = Image.open(os.path.join(m, f'{kind}-{body}-front-shadow.png'))
        rgb = img.convert('RGB')
        rgb = Image.composite(ImageChops.multiply(rgb, shadow.convert('RGB')), rgb, shadow.split()[3])
        rgb.resize((600, 720), Image.LANCZOS).save(os.path.join(out, f'{name}.png'), optimize=True)
        print('preview', name)


# Aperçus à la fin : ils réutilisent mockups et designs générés ci-dessus
if __name__ == '__main__':
    make_previews()
