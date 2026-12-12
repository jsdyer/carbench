"""Build the US ratings separately so a US outage cannot erase either catalogue."""
import argparse
import csv
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import io
import json
from pathlib import Path
import math
from urllib.request import Request, urlopen
from urllib.parse import urlparse
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "web/us/ratings.json"
DIRECT = "https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip"
MIRROR = "https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/all-vehicles-model"
EXPORT = MIRROR + "/exports/csv?select=id,year,make,model,vclass,fueltype,fueltype1,fueltype2,city08,highway08,comb08,combe,displ,cylinders,trany,drive,atvtype,phevblended&delimiter=%3B"
FIELDS = "id year make model vclass fueltype1 fueltype2 atvtype drive trany displ cylinders city08 highway08 comb08 combe".split()
SUPPORTED = {"Regular Gasoline", "Midgrade Gasoline", "Premium Gasoline", "Diesel", "Electricity"}


def get(url):
    req = Request(url, headers={"User-Agent": "CoolCode Car Bench ratings (https://coolcode.ca/carbench/)"})
    with urlopen(req, timeout=75) as response:
        if urlparse(response.url).scheme != "https" or urlparse(response.url).hostname not in {
            "www.fueleconomy.gov", "fueleconomy.gov", "public.opendatasoft.com"
        }:
            raise ValueError("Unexpected ratings host")
        data = response.read(80_000_001)
        if len(data)>80_000_000:
            raise ValueError("Excessive response")
        changed = response.headers.get("Last-Modified")
        return data, parsedate_to_datetime(changed).isoformat() if changed else None


def parse(data, delimiter):
    try:
        text=data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text=data.decode("cp1252")
    reader=csv.DictReader(io.StringIO(text), delimiter=delimiter)
    if not set(FIELDS).issubset(s.lower() for s in reader.fieldnames or []):
        raise ValueError("US schema changed")
    seen=set()
    vehicles=[]
    for row in reader:
        r={key.lower(): (value or "").strip() for key,value in row.items()}
        if r["id"] in seen or not r["id"].isdigit() or not r["make"] or not r["model"]:
            raise ValueError("Missing or duplicate US identity")
        seen.add(r["id"])
        if r["fueltype1"] not in SUPPORTED:
            continue
        r["year"]=int(r["year"])
        if not 1984<=r["year"]<=datetime.now(timezone.utc).year+3:
            raise ValueError("Unexpected model year")
        for key in ("city08","highway08","comb08","combe"):
            r[key]=float(r[key] or 0)
            if not math.isfinite(r[key]) or r[key]<0:
                raise ValueError("Invalid fuel or electricity use")
        required=("combe",) if r["fueltype1"]=="Electricity" else ("city08","highway08","comb08")
        if not all(r[k]>0 for k in required):
            continue
        vehicles.append([r[k] for k in FIELDS])
    return sorted(vehicles,key=lambda v:(-v[1],v[2],v[3],v[0])),len(seen)


def collect(mirror):
    if mirror:
        if OUTPUT.exists() and json.loads(OUTPUT.read_text())["source"]==DIRECT:
            raise ValueError("Keeping the previous direct EPA record")
        meta=json.loads(get(MIRROR)[0])["metas"]["default"]
        if meta["license"]!="Public domain" or "fueleconomy.gov" not in meta["references"]:
            raise ValueError("Recheck mirror attribution")
        body=get(EXPORT)[0]
        modified=meta["modified"]
    else:
        zipped,modified=get(DIRECT)
        with zipfile.ZipFile(io.BytesIO(zipped)) as source:
            entries=[e for e in source.infolist() if e.filename.lower().split("/")[-1]=="vehicles.csv"]
            if len(entries)!=1:
                raise ValueError("Expected one vehicle ratings CSV")
            entry=entries[0]
            if entry.file_size>90_000_000:
                raise ValueError("Oversized vehicle file")
            body=source.read(entry)
    records,total=parse(body,";" if mirror else ",")
    if mirror and total!=meta["records_count"]:
        raise ValueError("Partial mirror response")
    years={r[1] for r in records}
    if min(years)!=1984 or max(years)<2024 or len(records)<45000 or len(years)!=max(years)-1983:
        raise ValueError("Unexpected US coverage")
    if OUTPUT.exists():
        old=json.loads(OUTPUT.read_text())
        if (len(records)<len(old["vehicles"])*.98 or max(years)<max(r[1] for r in old["vehicles"])
                or mirror and old.get("modified") and modified<old["modified"]):
            raise ValueError("Refusing to replace more complete US coverage")
    result={"fields":FIELDS, "source":EXPORT if mirror else DIRECT,"modified":modified,
            "checked":datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "sha256":hashlib.sha256(body).hexdigest(),"total":total,"vehicles":records}
    OUTPUT.parent.mkdir(parents=True,exist_ok=True)
    temp=OUTPUT.with_suffix(".tmp")
    temp.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n")
    temp.replace(OUTPUT)
    print(f"US ratings: {len(records)} of {total} vehicles, {min(years)} to {max(years)}")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--mirror",action="store_true",help="Seed from EPA's dated public mirror")
    collect(parser.parse_args().mirror)
