"""Deterministic typography-only media: no network, AI API, or external artwork."""
import argparse, json, pathlib
from PIL import Image, ImageDraw, ImageFont
ROOT=pathlib.Path(__file__).resolve().parent.parent
W,H=1080,1350
PALETTES={
    "terminal": ("#101512","#EDE8DC","#75DBA2","#31423A"),
    "cream": ("#EDE8DC","#17201B","#356A4D","#C3C6B8"),
    "signal": ("#213C2F","#F4EFE4","#C9F6B0","#436857"),
}
def font(size,kind="mono"):
    names={"mono":"DejaVuSansMono.ttf","display":"DejaVuSans-Bold.ttf","body":"DejaVuSans.ttf"}
    return ImageFont.truetype(names[kind],size)
def wrap(draw,text,f,maxwidth):
    lines=[]
    for para in text.split("\n"):
        buf=""
        for word in para.split():
            candidate=(buf+" "+word).strip()
            if draw.textlength(candidate,font=f)<=maxwidth: buf=candidate
            else:
                if not buf: raise ValueError("Unbreakable word")
                lines.append(buf);buf=word
        if buf: lines.append(buf)
    return lines
def render_slide(post,index,output):
    bg,ink,accent,border=PALETTES[post["theme"]]
    im=Image.new("RGB",(W,H),bg);d=ImageDraw.Draw(im)
    margin=84
    d.rounded_rectangle((48,48,W-48,H-48),radius=34,outline=border,width=2)
    d.ellipse((margin,86,margin+15,101),fill=accent)
    d.text((margin+34,76),"humanity.exe_",font=font(35),fill=ink)
    right=f"LOG {post['id'].split('-')[1]}"
    d.text((W-margin,79),right,anchor="ra",font=font(25),fill=accent)
    d.line((margin,152,W-margin,152),fill=border,width=2)
    d.text((margin,214),post["series"],font=font(27),fill=accent)
    # fit the centre precisely; enforce widths, never silently crop.
    text=post["slides"][index]
    for size in range(96,45,-2):
        f=font(size,"display")
        lines=wrap(d,text,f,W-2*margin)
        line_h=int(size*1.20)
        if len(lines)*line_h<=660: break
    else: raise ValueError("Text does not fit")
    y=343+(660-len(lines)*line_h)//2
    for line in lines:
        d.text((margin,y),line,font=f,fill=ink)
        y+=line_h
    d.line((margin,1094,W-margin,1094),fill=border,width=2)
    d.text((margin,1130),"STATUS / "+post["status"],font=font(23),fill=accent)
    d.text((margin,1222),"INTELLIGENT SPECIES. QUESTIONABLE PROGRAMMING.",font=font(19),fill=ink)
    if len(post["slides"])>1:
        d.text((W-margin,1131),f"{index+1}/{len(post['slides'])}",anchor="ra",font=font(25),fill=accent)
    output.parent.mkdir(parents=True,exist_ok=True)
    im.save(output,"JPEG",quality=92,optimize=True,subsampling=0)
def render_post(post,target):
    for i in range(len(post["slides"])): render_slide(post,i,target/f"{i+1:02}.jpg")
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--id");p.add_argument("--out",type=pathlib.Path)
    p.add_argument("--all",action="store_true")
    a=p.parse_args()
    catalog=json.loads((ROOT/"automation/catalog.json").read_text())
    if a.all:
        for post in catalog: render_post(post,ROOT/"preview"/post["id"])
    else:
        post=next(x for x in catalog if x["id"]==a.id)
        render_post(post,a.out)
if __name__=="__main__":main()
