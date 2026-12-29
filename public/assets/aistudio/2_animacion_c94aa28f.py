import cairo, math, random, json, sys, subprocess, numpy as np
from PIL import Image
W,H,FPS=1080,1920,30
meta=json.load(open("meta.json")); starts=np.cumsum([0]+[m[2] for m in meta]).tolist()
TAU=2*math.pi
def clamp(v,a=0,b=1): return max(a,min(b,v))
def ease(v): v=clamp(v); return v*v*(3-2*v)
def back(v): v=clamp(v)-1; return 1+v*v*(2.7*v+1.7)
def col(c,h,a=1): c.set_source_rgba(int(h[0:2],16)/255,int(h[2:4],16)/255,int(h[4:],16)/255,a)
def circ(c,x,y,r,h,a=1): col(c,h,a); c.arc(x,y,r,0,TAU); c.fill()
def glow(c,x,y,r,h,a=.8):
    g=cairo.RadialGradient(x,y,0,x,y,r); rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    g.add_color_stop_rgba(0,*rgb,a); g.add_color_stop_rgba(1,*rgb,0); c.set_source(g); c.arc(x,y,r,0,TAU); c.fill()
def grad(c,y0,y1,a,b):
    g=cairo.LinearGradient(0,y0,0,y1)
    for s,h in ((0,a),(1,b)): g.add_color_stop_rgb(s,*[int(h[i:i+2],16)/255 for i in (0,2,4)])
    c.set_source(g); c.rectangle(-300,y0,W+600,y1-y0); c.fill()
def sky(c,t,gy):
    grad(c,-900,gy+10,"4FB3EE","FFE9C2")
    glow(c,860,260,330,"FFF2A8",.9); circ(c,860,260,90,"FFE566")
    for i,(x,y,s) in enumerate([(100,300,1),(600,520,.7),(950,130,.85)]):
        x=(x+t*(14+i*7))%1500-200
        for dx,dy,r in [(0,0,60),(65,-28,75),(140,0,58),(70,14,70)]: circ(c,x+dx*s,y+dy*s,r*s,"FFFFFF",.85)
    for k,(h,base,am) in enumerate([("8FCF9B",gy-260,70),("62B277",gy-150,55)]):
        col(c,h); c.move_to(-300,gy+10)
        for x in range(-300,W+301,30): c.line_to(x,base+am*math.sin(x/190+k*2.4))
        c.line_to(W+300,gy+10); c.fill()
def ground(c,gy):
    grad(c,gy,H+600,"7A4E34","2E1C18")
    r=random.Random(5)
    for _ in range(110): circ(c,r.randrange(-100,W+100),r.randrange(gy+80,H+200),r.randrange(5,18),"A0704C",.35)
    col(c,"6FBE44"); c.rectangle(-300,gy-6,W+600,44); c.fill()
def grass(c,gy,t):
    r=random.Random(9); c.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(120):
        x=r.randrange(-60,W+60); h=r.randrange(20,58); s=math.sin(t*2.2+x/120)*9
        col(c,"5AAA38" if i%2 else "86D152"); c.set_line_width(8); c.move_to(x,gy+8); c.curve_to(x,gy-h*.5,x+s*.4,gy-h*.8,x+s,gy-h); c.stroke()
def tree(c,x,gy,s,t,mood="happy",seed=1,dim=0):
    r=random.Random(seed); sw=math.sin(t*1.4+seed)*.022
    c.save(); c.translate(x,gy)
    glow(c,0,0,1,"000000",0); c.save(); c.scale(1,.18); circ(c,0,0,190*s,"000000",.2); c.restore()
    c.scale(s,s)
    g=cairo.LinearGradient(-70,0,70,0); g.add_color_stop_rgb(0,.62,.42,.25); g.add_color_stop_rgb(1,.36,.22,.13); c.set_source(g)
    c.move_to(-92,12); c.curve_to(-35,-30,-45,-200,-34,-360); c.line_to(34,-360); c.curve_to(45,-200,35,-30,92,12); c.close_path(); c.fill()
    c.rotate(sw)
    c.set_line_cap(cairo.LINE_CAP_ROUND); col(c,"6B4226"); c.set_line_width(30)
    for dx in (-130,130): c.move_to(0,-260); c.curve_to(dx*.4,-300,dx*.8,-320,dx,-390); c.stroke()
    blobs=[(-170,-410,125),(175,-405,125),(-105,-545,135),(110,-550,135),(0,-630,140),(0,-430,175),(-60,-350,95),(75,-355,95)]
    for layer,(h,off,k) in enumerate([("246B3C",14,1.04),("35964F",0,1),("52B560",-22,.76)]):
        for i,(bx,by,br) in enumerate(blobs):
            w=math.sin(t*2+i*1.3+seed)*7
            circ(c,bx+w+off*.3,by+off+math.cos(t*1.7+i)*4,br*k,h)
    for i in range(70):
        a=r.random()*TAU; q=math.sqrt(r.random()); lx=math.cos(a)*q*250+math.sin(t*3+i)*5; ly=-490+math.sin(a)*q*220
        c.save(); c.translate(lx,ly); c.rotate(a+math.sin(t*2.5+i)*.3); c.scale(1,.5); circ(c,0,0,23,"8BD96C" if i%3 else "1F7A43",.75); c.restore()
    if mood:
        ey=-445; blink=.1 if (t+seed*.7)%3.1<.12 else 1
        lx=math.sin(t*.9+seed)*7
        for k in (-66,66):
            c.save(); c.translate(k,ey); c.scale(1,blink); circ(c,0,0,42,"FFFFFF"); circ(c,lx,3,22,"222233"); circ(c,lx+8,-7,8,"FFFFFF"); c.restore()
        c.set_line_width(13); col(c,"3A2015")
        if mood=="happy":
            c.arc(0,ey+45,48,.25,math.pi-.25); c.stroke()
            for k in (-125,125): circ(c,k,ey+55,25,"FF8FA0",.6)
        elif mood=="wow": c.save(); c.translate(0,ey+88); c.scale(1,1.3); circ(c,0,0,24+4*math.sin(t*7),"3A2015"); c.restore()
        else:
            c.move_to(-48,ey+102); c.curve_to(-20,ey+68,20,ey+68,48,ey+102); c.stroke()
            for k,d in ((-66,1),(66,-1)): c.move_to(k-35,ey-52-d*8); c.line_to(k+35,ey-52-d*28); c.stroke()
    c.restore()
def bez(p,u):
    a,b,d,e=p; v=1-u
    return tuple(v**3*a[i]+3*v*v*u*b[i]+3*v*u*u*d[i]+u**3*e[i] for i in (0,1))
def path(c,p,u,w,h,a=1):
    col(c,h,a); c.set_line_width(w); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(*p[0])
    for i in range(1,41): c.line_to(*bez(p,u*i/40))
    c.stroke()
def roots(c,x,gy,s=1):
    for k,(ex,ey) in enumerate([(-230,230),(-100,360),(60,390),(210,250)]):
        p=((x,gy),(x+ex*.1*s,gy+ey*.6*s),(x+ex*.8*s,gy+ey*.4*s),(x+ex*s,gy+ey*s))
        path(c,p,1,26*s,"C08D5C"); path(c,((x+ex*.45*s,gy+ey*.5*s),(x+ex*.7*s,gy+ey*.6*s),(x+ex*.6*s,gy+ey*.9*s),(x+ex*.8*s,gy+ey*1.05*s)),1,10*s,"C08D5C")
def net(c,xs,gy,t,grow,h,flow=1,alpha=1,rev=False):
    i=0
    for a,b in zip(xs,xs[1:]):
        for dep in (170,330,460):
            p=((a+40,gy+dep*.55),(a+(b-a)*.3,gy+dep*1.25),(a+(b-a)*.7,gy+dep*.6),(b-40,gy+dep*.7))
            path(c,p,grow,24,"3CE8D0",.18*alpha); path(c,p,grow,7,"8CFFF0",alpha)
            if flow:
                for k in range(3):
                    u=(t*.38+k/3+i*.17)%1
                    if rev:u=1-u
                    if u<grow:
                        x,y=bez(p,u); glow(c,x,y,46,h,.85*alpha); circ(c,x,y,11,"FFFFFF",alpha)
            i+=1
def bug(c,x,y,t,flip=1):
    c.save(); c.translate(x,y); c.scale(flip,1)
    for k in range(6):
        yy=math.sin(t*10-k)*11
        circ(c,k*34,yy,31,"A6D82F" if k%2 else "8BC220")
        for d in (-12,12): circ(c,k*34+d,yy+32,7,"4E6B12")
    hx,hy=6*34,math.sin(t*10-6)*11
    circ(c,hx,hy,40,"B9E63F"); circ(c,hx+14,hy-10,11,"FFFFFF"); circ(c,hx+17,hy-9,6,"111111")
    col(c,"4E6B12"); c.set_line_width(6)
    for d in (-8,20): c.move_to(hx+d,hy-35); c.line_to(hx+d+12,hy-70); c.stroke()
    c.restore()
def wifi(c,x,y,t,h="1E6FE8",a=1):
    c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_width(32)
    for i,r in enumerate((70,135,200)):
        k=back((t*1.6-i*.25)%2.2/.5) if t<1.4 else 1+.05*math.sin(t*6-i)
        col(c,h,a); c.arc(x,y,max(1,r*k),math.pi*1.25,math.pi*1.75); c.stroke()
    circ(c,x,y,28,h,a)
def leaves(c,t,n=14):
    r=random.Random(21)
    for i in range(n):
        x=r.randrange(W)+math.sin(t*1.5+i)*70; y=(r.randrange(H)+t*(70+i*6))%1300
        c.save(); c.translate(x,y); c.rotate(t*1.8+i); c.scale(1,.45+.2*math.sin(t*3+i)); circ(c,0,0,18,"7CCB55" if i%3 else "F2B63D",.85); c.restore()
def cam(c,z,fx=540,fy=960,dy=0): c.translate(540,960+dy); c.scale(z,z); c.translate(-fx,-fy)
def scene(c,i,p,t,dur):
    s=t
    if i==0:
        e=ease(p*1.25); cam(c,1.45-.45*e,540,650+310*e); sky(c,t,1330); tree(c,90,1300,.62,t,None,4); tree(c,1000,1300,.7,t,None,5)
        ground(c,1330); tree(c,540,1340,1.15,t,"wow",2); grass(c,1340,t); leaves(c,t)
        if s>.9: wifi(c,540,480,s-.9)
    elif i in (1,2,3,5,6,7):
        gy=930; xs=[230,850]
        if i==7: xs=[20,370,710,1060]
        if i==1: cam(c,1.3-.3*ease(p*1.4),540,1050-90*ease(p*1.4))
        elif i==7: cam(c,1.25-.25*ease(p),540,960)
        else: cam(c,1+.07*ease(p),540,960)
        sky(c,t,gy); ground(c,gy)
        for x in xs: roots(c,x,gy,.8 if i==7 else 1)
        color={1:"7DFFF0",2:"5EC8FF",3:"FF4040",5:"FFD84A",6:"9AAAB5",7:"FFE27A"}[i]
        al=1-.72*ease((p-.2)*1.8) if i==6 else 1
        net(c,xs,gy,t,ease(s/2.2) if i==1 else 1,color,1,al,rev=i==5)
        for n,x in enumerate(xs):
            sc={5:(1.0,.55),}.get(i,(.78,.78))[n] if i!=7 else .55
            mood="happy"
            if i==3: mood="sad" if n==0 else ("wow" if p>.55 else "happy")
            if i==6 and p>.4: mood="sad"
            jit=math.sin(t*35)*7 if i==3 and n==0 and p<.7 else 0
            tree(c,x+jit,gy,sc,t,mood,n+1)
        grass(c,gy,t)
        if i==2:
            for k in range(3):
                u=(s*.42+k/3)%1; x=230+620*u if k!=1 else 850-620*u; y=420-210*math.sin(math.pi*u)
                c.save(); c.translate(x,y); c.rotate(math.sin(t*3+k)*.12)
                col(c,"FFFFFF"); c.rectangle(-60,-40,120,80); c.fill(); col(c,"1E6FE8"); c.set_line_width(8); c.move_to(-60,-40); c.line_to(0,8); c.line_to(60,-40); c.stroke(); c.restore()
        if i==3:
            bug(c,-260+360*ease(p*2.2),530,t); bug(c,-340+330*ease(p*2),760,t+.6)
            for k in range(5): 
                u=(s*1.3+k/5)%1; circ(c,230+math.cos(k*2)*190*u,520+260*u*u,16*(1-u),"52B560")
        if i==5:
            for k in range(14):
                u=(s*.4+k/14)%1; x=230+620*u; y=1330+90*math.sin(u*math.pi)+math.sin(k*3)*30
                glow(c,x,y,38,"FFD84A",.9); circ(c,x,y,9,"FFF6C0")
        if i==6:
            a=back(s/.6); c.save(); c.translate(540,370); c.scale(a,a); c.rotate(math.sin(t*3)*.08)
            glow(c,0,0,230,"FFFFFF",.9); c.select_font_face("Poppins",0,1); c.set_font_size(280); col(c,"E8483C")
            x=c.text_extents("?"); c.move_to(-x.width/2-x.x_bearing,-x.height/2-x.y_bearing); c.show_text("?"); c.restore()
        if i==7:
            for k in range(45):
                r=random.Random(k); x=r.randrange(W)+30*math.sin(t+k); y=1000+r.randrange(700)-(t*30)%80
                glow(c,x,y,22+8*math.sin(t*3+k),"FFF09A",.8)
    elif i==4:
        cam(c,1+.08*ease(p),540,960); sky(c,t,1330); ground(c,1330)
        for n,x in enumerate((290,800)):
            tree(c,x,1340,.83,t,"happy",n+3)
            a=back((s-.7-n*.3)/.6)
            if s>.7+n*.3:
                for k in range(3):
                    u=(s*.7+k/3)%1; col(c,"FFF07A",(1-u)*.9); c.set_line_width(14); c.arc(x,950,250+150*u,0,TAU); c.stroke()
                c.save(); c.translate(x,1080); c.scale(a,a)
                col(c,"2E86F0"); c.move_to(-85,-95); c.line_to(85,-95); c.curve_to(85,30,50,80,0,115); c.curve_to(-50,80,-85,30,-85,-95); c.fill()
                col(c,"FFFFFF"); c.set_line_width(24); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(-35,0); c.line_to(-8,32); c.line_to(42,-35); c.stroke(); c.restore()
        grass(c,1340,t); bug(c,-200+300*ease(p),1620,t)
def subtitle(c,text,el,dur):
    ws=text.split(); ch=[" ".join(ws[k:k+3]) for k in range(0,len(ws),3)]
    tot=sum(map(len,ch)); acc=0
    for q in ch:
        st=acc; acc+=len(q)/tot*dur
        if el<=acc: break
    a=back((el-st)/.22)
    c.select_font_face("Poppins",0,1); c.set_font_size(76)
    w=c.text_extents(q).x_advance; k=min(1,940/w)*(.8+.2*a)
    c.save(); c.translate(540,1600); c.scale(k,k); c.move_to(-w/2,0); c.text_path(q)
    col(c,"140A30"); c.set_line_width(20); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve(); col(c,"FFFFFF"); c.fill(); c.restore()
im=Image.open("logo.png").convert("RGBA").resize((1080,1080),Image.LANCZOS)
a=np.array(im); edge=np.minimum(1,np.minimum(np.arange(1080),1079-np.arange(1080))/90); a[...,3]=(a[...,3]*edge[:,None]).astype(np.uint8)
a=a.astype(np.float32); a[...,:3]*=a[...,3:]/255
buf=bytearray(a[...,[2,1,0,3]].astype(np.uint8).tobytes()); LOGO=cairo.ImageSurface.create_for_data(buf,cairo.FORMAT_ARGB32,1080,1080)
def logo(c,s):
    grad(c,0,H,"3704B2","3A06B6")
    glow(c,540,800,850,"7B3CFF",.35+.1*math.sin(s*3))
    k=.25+.75*back(s/.9)+.025*ease((s-1)/4)*1
    c.save(); c.translate(540,960+8*math.sin(s*2)); c.scale(k,k); c.rotate((1-ease(s/.8))*-.15); c.set_source_surface(LOGO,-540,-540); c.paint(); c.restore()
    r=random.Random(4)
    for i in range(70):
        u=(r.random()+s*.07)%1; x=r.randrange(W); y=H-u*H
        if 420<y<1500: continue
        circ(c,x+20*math.sin(s*2+i),y,r.randrange(5,16),["FFF01F","14DCC8","8B2BE8","FFFFFF"][i%4],.85)
    for i,(x,y) in enumerate([(150,260),(920,330),(230,1650),(860,1580),(540,200),(120,1450),(960,1760)]):
        q=max(0,math.sin(s*3+i*1.7))*45
        col(c,"FFF7A0" if i%2 else "5FF5E4"); c.move_to(x,y-q)
        for dx,dy in ((q,0),(0,q),(-q,0),(0,-q)): c.curve_to(x,y,x,y,x+dx,y+dy)
        c.fill()
def frame(g):
    i=0
    while i<len(meta)-1 and g>=starts[i+1]: i+=1
    el=(g-starts[i])/FPS; dur=meta[i][2]/FPS; t=g/FPS
    surf=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(surf)
    def draw(j,e,d):
        c.save()
        if j>=8: logo(c,(g-starts[8])/FPS)
        else: scene(c,j,clamp(e/d),e,d)
        c.restore()
    T=.45
    if i>0 and i!=9 and el<T:
        pd=meta[i-1][2]/FPS; draw(i-1,pd+el,pd)
        q=ease(el/T); c.save(); c.arc(540,960,q*1120,0,TAU); c.clip(); draw(i,el,dur); c.restore()
        col(c,"FFF01F",1-q); c.set_line_width(28); c.arc(540,960,q*1120,0,TAU); c.stroke()
    else: draw(i,el,dur)
    if i<8: subtitle(c,meta[i][0],max(0,el-.15),meta[i][1])
    surf.flush(); return bytes(surf.get_data()),surf
if sys.argv[1]=="sheet":
    sh=Image.new("RGB",(1350,960))
    for i,m in enumerate(meta):
        frame(int(starts[i]+m[2]*.72))[1].write_to_png("p.png"); sh.paste(Image.open("p.png").resize((270,480)),((i%5)*270,(i//5)*480))
    sh.save("sheet.png")
else:
    k=int(sys.argv[1]); N=starts[-1]; a0,a1=N*k//3,N*(k+1)//3
    ff=subprocess.Popen(f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt bgra -s {W}x{H} -r {FPS} -i - -c:v libx264 -preset veryfast -crf 22 -pix_fmt yuv420p part{k}.mp4".split(),stdin=subprocess.PIPE)
    for g in range(a0,a1): ff.stdin.write(frame(g)[0])
    ff.stdin.close(); ff.wait()
