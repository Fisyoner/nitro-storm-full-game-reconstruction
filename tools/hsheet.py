import sys; from PIL import Image; S='/tmp/claude-0/s/204499687793/scratchpad'; m=sys.argv[1]; N=sys.argv[2:]
W=Image.new('RGB',(1600,360*((len(N)+1)//2)))
for i,n in enumerate(N): W.paste(Image.open(f'{S}/prev/h_{m}_{n}.png').convert('RGB'),(i%2*800,i//2*360))
W.save(S+'/h.jpg')
