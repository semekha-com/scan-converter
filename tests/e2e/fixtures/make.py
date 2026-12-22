# Makes the fixtures in this folder (fictional documents). Needs Ghostscript:  python3 tests/e2e/fixtures/make.py
import struct, subprocess
D = 'tests/e2e/fixtures/'
W, H = 595, 842
def sheet(n, ink=0.05):
    # a rule across the page (the tests measure the tilt by it), a title and lines of text
    s = f'{ink} setgray 48 760 499 4 rectfill /Helvetica-Bold findfont 20 scalefont setfont 48 780 moveto (Sample document No. {n}) show /Helvetica findfont 13 scalefont setfont\n'
    for i in range(26): s += f'48 {735 - i * 25} moveto ({i + 1}. Fictional line of text {n * 100 + i}, amount {i * 137 + 50}.00) show\n'
    return s
page = lambda body, w=W, h=H: f'<< /PageSize [{w} {h}] >> setpagedevice gsave {body} grestore showpage\n'
fill = lambda g, w=W, h=H: f'{g} setgray 0 0 {w} {h} rectfill '
turn = lambda a, body, w, h: f'gsave {w / 2} {h / 2} translate {a} rotate {-W / 2} {-H / 2} translate {body} grestore'
def gs(name, dev, res, ps, *opt):
    subprocess.run(['gs', '-q', '-dNOPAUSE', '-dBATCH', '-dSAFER', f'-sDEVICE={dev}', f'-r{res}', '-dTextAlphaBits=4', '-dGraphicsAlphaBits=4', *opt, f'-sOutputFile={D}{name}', '-'], input=ps.encode(), check=True) if dev != 'tiffg4' else \
    subprocess.run(['gs', '-q', '-dNOPAUSE', '-dBATCH', '-dSAFER', f'-sDEVICE={dev}', f'-r{res}', *opt, f'-sOutputFile={D}{name}', '-'], input=ps.encode(), check=True)
gs('g4.tif', 'tiffg4', 150, ''.join(page(sheet(n)) for n in (1, 2, 3)))
gs('lzw.tif', 'tiffgray', 75, page(sheet(4)), '-sCompression=lzw')
gs('pack.tif', 'tiff24nc', 75, page(sheet(5)), '-sCompression=pack')
gs('skew.tif', 'tiffgray', 150, page(turn(3.2, sheet(6), 650, 880), 650, 880), '-sCompression=lzw')
# paper on a dark scanner lid, tilted the other way
gs('lid.tif', 'tiffgray', 150, page(fill(.18, 760, 980) + turn(-4.5, fill(.97) + sheet(7), 760, 980), 760, 980), '-sCompression=lzw')
# pale text under uneven light
gs('pale.tif', 'tiffgray', 150, page(''.join(f'{.94 - .22 * i / 60} setgray {i * W / 60} 0 {W / 60 + 1} {H} rectfill ' for i in range(60)) + sheet(8, .52)), '-sCompression=lzw')
gs('stamp.tif', 'tiff24nc', 75, page(sheet(9) + ' .15 .25 .8 setrgbcolor 9 setlinewidth 430 160 60 0 360 arc stroke 385 153 moveto /Helvetica-Bold findfont 24 scalefont setfont (STAMP) show'), '-sCompression=lzw')
# a phone photo: stored sideways, the EXIF tag says "turn right"
gs('phone.jpg', 'jpeg', 72, page(fill(.9, 300, 200) + '.7 0 0 setrgbcolor 0 150 60 50 rectfill', 300, 200))
j = open(D + 'phone.jpg', 'rb').read()
exif = b'Exif\0\0' + b'II*\0' + struct.pack('<IH', 8, 1) + struct.pack('<HHIHH', 0x0112, 3, 1, 6, 0) + struct.pack('<I', 0)
open(D + 'phone.jpg', 'wb').write(j[:2] + b'\xff\xe1' + struct.pack('>H', len(exif) + 2) + exif + j[2:])
# g4.tif whose second page points past the end of the file, as after a broken copy
b = bytearray(open(D + 'g4.tif', 'rb').read())
def ifds():
    o = struct.unpack_from('<I', b, 4)[0]
    while o:
        n = struct.unpack_from('<H', b, o)[0]; yield o, n; o = struct.unpack_from('<I', b, o + 2 + n * 12)[0]
o, n = list(ifds())[1]
for i in range(n):
    p = o + 2 + i * 12; tag, typ, cnt, val = struct.unpack_from('<HHII', b, p)
    if tag == 273:
        if cnt == 1: struct.pack_into('<I', b, p + 8, len(b) + 5000)
        else:
            for k in range(cnt): struct.pack_into('<I', b, val + k * 4, len(b) + 5000 + k)
open(D + 'broken.tif', 'wb').write(b)
