"""Extract the Türkiye subset of Overture Maps (OpenStreetMap-derived) to local parquet.
usage: extract.py OUTDIR layer [layer...]"""
import sys, os, time
import pyarrow as pa, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow.compute as pc
REL='2026-12-16.0'
R=f'overturemaps-us-west-2/release/{REL}/'
B=(25.5,35.75,44.95,42.25)
LAY={
 'segment':('theme=transportation/type=segment',['id','subtype','class','subclass','names','connectors','road_flags','level_rules','access_restrictions','speed_limits','routes','road_surface','geometry']),
 'division':('theme=divisions/type=division',['id','subtype','class','names','country','region','hierarchies','population','geometry']),
 'division_area':('theme=divisions/type=division_area',['id','subtype','names','country','region','division_id','is_land','geometry']),
 'building':('theme=buildings/type=building',['height','num_floors','class','subtype','names','geometry']),
 'land_cover':('theme=base/type=land_cover',['subtype','cartography','geometry']),
 'water':('theme=base/type=water',['subtype','class','names','geometry']),
 'land_use':('theme=base/type=land_use',['subtype','class','names','geometry']),
 'infrastructure':('theme=base/type=infrastructure',['subtype','class','names','geometry']),
 'place':('theme=places/type=place',['names','basic_category','taxonomy','confidence','geometry']),
}
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),request_timeout=120,connect_timeout=30)
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
for l in sys.argv[2:]:
    p,cols=LAY[l]; t=time.time()
    f=(pc.field('bbox','xmin')<B[2])&(pc.field('bbox','xmax')>B[0])&(pc.field('bbox','ymin')<B[3])&(pc.field('bbox','ymax')>B[1])
    d=ds.dataset(R+p,filesystem=s3,format='parquet')
    w=None;n=0
    for b in d.scanner(columns=cols,filter=f,batch_size=65536,batch_readahead=8,fragment_readahead=6).to_batches():
        if not b.num_rows: continue
        if w is None: w=pq.ParquetWriter(f'{out}/{l}.tmp',b.schema,compression='zstd')
        w.write_batch(b); n+=b.num_rows
    w.close(); os.rename(f'{out}/{l}.tmp',f'{out}/{l}.parquet')
    print(l,n,round(time.time()-t),'s',os.path.getsize(f'{out}/{l}.parquet')/1e6,'MB',flush=True)
