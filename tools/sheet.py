import sys; from PIL import Image; O='/tmp/claude-0/s/204499687793/scratchpad/prev/'
ids=sys.argv[2:]; W=Image.new('RGB',(420*len(ids),640+420*3))
for i,c in enumerate(ids):
    y=0
    for s,h in(('a',640),('b',420),('c',420),('d',420)):
        try: W.paste(Image.open(O+f'{c}_{s}.png').convert('RGB'),(i*420,y))
        except Exception as e: print(e)
        y+=h
W.resize((W.width*2//3,W.height*2//3)).save(sys.argv[1])
