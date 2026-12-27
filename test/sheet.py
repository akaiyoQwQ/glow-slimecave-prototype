# 画像を並べて1枚にまとめる（確認用）
import sys, glob
from PIL import Image
files = sorted(glob.glob('/home/user/build/shots/*.jpg'))
names = sys.argv[2:]
if names: files = [f for f in files if any(n in f for n in names)]
cols = 2; w, h = 720, 405
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * h))
for i, f in enumerate(files):
    sheet.paste(Image.open(f).convert('RGB').resize((w, h)), ((i % cols) * w, (i // cols) * h))
sheet.save(sys.argv[1], quality=82)
