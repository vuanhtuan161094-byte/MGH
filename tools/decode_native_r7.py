#!/usr/bin/env python3
"""Decode the pinned owner-held 2.5.5 XAPK configuration archives.
Output indexed JSON records in original order; preserve conflicting duplicate keys.
No downloads or original client execution.
"""
import argparse, hashlib, io, json, lzma, struct, zipfile
from pathlib import Path
from collections import Counter
LOCK = "8c4f7974a301fed31694fe891866686aa05dee7b9873472ac6d15961856f068d"
def decode(blob):
    if blob[:8] != b'CFFC#x$$' or len(blob) < 37:
        raise ValueError("Unknown container")
    length, compressed = struct.unpack_from(">II",blob,25)
    if compressed != len(blob)-37 or not 0 < length < 100_000_000:
        raise ValueError("Header size mismatch")
    prop=blob[16]
    filt={"id":lzma.FILTER_LZMA1,"dict_size":int.from_bytes(blob[17:21],"little"),
          "lc":prop%9,"lp":prop//9%5,"pb":prop//45}
    dec=lzma.LZMADecompressor(format=lzma.FORMAT_RAW,filters=[filt])
    raw=dec.decompress(blob[37:],max_length=length+2)
    if len(raw)==length+1 and raw[-1:]==b'\0':
        raw=raw[:-1]
    if len(raw)!=length:
        raise ValueError("Decoded length mismatch")
    return raw
def records(idx,pak):
    result=[]; pos=0; end=0
    while pos<len(idx):
        size=struct.unpack_from(">I",idx,pos)[0];pos+=4
        if not 0<size<1000 or pos+size+8>len(idx): raise ValueError("Index bounds")
        key=idx[pos:pos+size].decode("utf-8");pos+=size
        off,n=struct.unpack_from(">II",idx,pos);pos+=8
        if off!=end or off+n>len(pak): raise ValueError("Noncontiguous or invalid record")
        result.append({"key":key,"record":json.loads(pak[off:off+n])});end=off+n
    if end!=len(pak): raise ValueError("Unindexed payload")
    return result
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("xapk",type=Path);p.add_argument("output",type=Path)
    a=p.parse_args()
    with a.xapk.open("rb") as f:
        if hashlib.file_digest(f,"sha256").hexdigest()!=LOCK: raise SystemExit("XAPK hash mismatch")
    with zipfile.ZipFile(a.xapk) as outer, zipfile.ZipFile(io.BytesIO(outer.read("mobi.mgh.mong.daihiep.apk"))) as apk:
        a.output.mkdir(parents=True,exist_ok=False)
        names=sorted(n[:-4] for n in apk.namelist() if n.startswith("assets/data/config/") and n.endswith(".pak"))
        total=0; unique=0; report={}
        for n in names:
            ib,pb=apk.read(n+".idx"),apk.read(n+".pak")
            rows=records(decode(ib),decode(pb));name=n.rsplit("/",1)[-1]
            counts=Counter(r["key"] for r in rows)
            total+=len(rows);unique+=len(counts)
            report[name]={"rows":len(rows),"duplicate_keys":[k for k,c in counts.items() if c>1],"idx_sha256":hashlib.sha256(ib).hexdigest(),"pak_sha256":hashlib.sha256(pb).hexdigest()}
            (a.output/(name+".json")).write_text(json.dumps(rows,ensure_ascii=False),encoding="utf-8")
        if (len(names),total,unique)!=(120,39397,37590): raise ValueError("Unexpected source census")
        (a.output/"receipt.json").write_text(json.dumps({"tables":len(names),"rows":total,"unique_keys":unique,"sources":report},indent=2),encoding="utf-8")
        print("PASS",len(names),total,unique)
if __name__=="__main__": main()
